/**
 * RoomStore: where the stateless HTTP host keeps classrooms between requests.
 *
 *  - room value  : `${version}|${json}`  (one key per class; compare-and-set on the version prefix)
 *  - live hash   : playerId -> JSON LiveEntry (last pose + "last seen"; written on every poll, never conflicts)
 *
 * Two implementations: MemoryStore (tests / laptop mode) and UpstashStore (Redis over plain HTTPS `fetch`,
 * so it needs no npm package and works on both Vercel and Netlify).
 */

export type CasResult = 'ok' | 'conflict' | 'missing';

export interface ReadOptions {
  /** Write this player's live entry first (same round trip). */
  self?: { id: string; value: string };
  /** Also return every live entry of the room. */
  wantLive: boolean;
}

export interface RoomStore {
  /** Atomically creates the room; false when the code is already taken. */
  create(code: string, value: string, ttlSec: number): Promise<boolean>;
  /** Replaces the room only when its current version equals `expectedVer`. */
  cas(code: string, expectedVer: number, value: string, ttlSec: number): Promise<CasResult>;
  read(code: string, opts: ReadOptions): Promise<{ room: string | null; live: Record<string, string> }>;
}

export const ROOM_TTL_SEC = 12 * 3600;

export const encodeRoom = (ver: number, json: string): string => `${ver}|${json}`;
export function decodeRoom(value: string): { ver: number; json: string } | null {
  const i = value.indexOf('|');
  if (i < 1) return null;
  const ver = Number(value.slice(0, i));
  return Number.isInteger(ver) ? { ver, json: value.slice(i + 1) } : null;
}

// -----------------------------------------------------------------------------------------------
// In-memory (single process: tests, `npm run server`, laptop mode). NOT usable on serverless hosts.
// -----------------------------------------------------------------------------------------------
export class MemoryStore implements RoomStore {
  private rooms = new Map<string, { value: string; exp: number }>();
  private lives = new Map<string, Map<string, string>>();
  constructor(private readonly now: () => number = Date.now) {}

  private get(code: string): string | null {
    const r = this.rooms.get(code);
    if (!r) return null;
    if (r.exp <= this.now()) { this.rooms.delete(code); this.lives.delete(code); return null; }
    return r.value;
  }
  async create(code: string, value: string, ttlSec: number) {
    if (this.get(code) !== null) return false;
    this.rooms.set(code, { value, exp: this.now() + ttlSec * 1000 });
    return true;
  }
  async cas(code: string, expectedVer: number, value: string, ttlSec: number): Promise<CasResult> {
    const cur = this.get(code);
    if (cur === null) return 'missing';
    if (decodeRoom(cur)?.ver !== expectedVer) return 'conflict';
    this.rooms.set(code, { value, exp: this.now() + ttlSec * 1000 });
    return 'ok';
  }
  async read(code: string, opts: ReadOptions) {
    const room = this.get(code);
    if (room === null) return { room: null, live: {} };
    let live = this.lives.get(code);
    if (!live) this.lives.set(code, (live = new Map()));
    if (opts.self) live.set(opts.self.id, opts.self.value);
    return { room, live: opts.wantLive ? Object.fromEntries(live) : {} };
  }
}

// -----------------------------------------------------------------------------------------------
// Upstash Redis (REST). Free plan: 500K commands / month, no card stated on their pricing page.
// -----------------------------------------------------------------------------------------------
type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) =>
  Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

const CAS_SCRIPT = `
local cur = redis.call('GET', KEYS[1])
if not cur then return -1 end
local v = string.match(cur, '^(%d+)|')
if v ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
redis.call('EXPIRE', KEYS[2], ARGV[3])
return 1
`;

export class UpstashStore implements RoomStore {
  private readonly base: string;
  constructor(
    url: string,
    private readonly token: string,
    private readonly fetchFn: Fetch = (globalThis as any).fetch,
    private readonly random: () => number = Math.random
  ) {
    this.base = url.replace(/\/+$/, '');
  }

  private roomKey = (c: string) => `tga:room:${c}`;
  private liveKey = (c: string) => `tga:live:${c}`;

  private async call(path: string, body: unknown): Promise<any> {
    let res;
    try {
      res = await this.fetchFn(`${this.base}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (e) {
      const why = String((e as any)?.cause?.code ?? (e as any)?.cause?.message ?? (e as Error)?.message ?? 'unknown');
      throw new Error(
        `Penyimpanan data (Upstash) tidak dapat dihubungi (${why.slice(0, 80)}). ` +
        'Periksa UPSTASH_REDIS_REST_URL: harus diawali https:// dan diambil dari bagian "REST API" di Upstash.'
      );
    }
    if (!res.ok) throw new Error(`Penyimpanan data (Upstash) menolak permintaan (HTTP ${res.status}). Periksa URL/token.`);
    return res.json();
  }

  async create(code: string, value: string, ttlSec: number): Promise<boolean> {
    const r = await this.call('', ['SET', this.roomKey(code), value, 'NX', 'EX', String(ttlSec)]);
    return r?.result === 'OK';
  }

  async cas(code: string, expectedVer: number, value: string, ttlSec: number): Promise<CasResult> {
    const r = await this.call('', [
      'EVAL', CAS_SCRIPT, '2', this.roomKey(code), this.liveKey(code), String(expectedVer), value, String(ttlSec),
    ]);
    if (r?.error) throw new Error('Penyimpanan data (Upstash) error: ' + String(r.error));
    return r?.result === 1 ? 'ok' : r?.result === -1 ? 'missing' : 'conflict';
  }

  async read(code: string, opts: ReadOptions) {
    const cmds: unknown[][] = [];
    if (opts.self) cmds.push(['HSET', this.liveKey(code), opts.self.id, opts.self.value]);
    cmds.push(['GET', this.roomKey(code)]);
    if (opts.wantLive) cmds.push(['HGETALL', this.liveKey(code)]);
    // The hash has no TTL of its own until the next structural write refreshes it; top it up now and then.
    if (opts.self && this.random() < 0.05) cmds.push(['EXPIRE', this.liveKey(code), String(ROOM_TTL_SEC)]);
    const out: Array<{ result?: unknown; error?: string }> = await this.call('/pipeline', cmds);
    if (!Array.isArray(out)) throw new Error('Respons penyimpanan data tidak valid.');
    const err = out.find((o) => o?.error);
    if (err) throw new Error('Penyimpanan data (Upstash) error: ' + err.error);
    let i = opts.self ? 1 : 0;
    const room = (out[i++]?.result as string | null) ?? null;
    const live: Record<string, string> = {};
    if (opts.wantLive) {
      const h = out[i]?.result;
      if (Array.isArray(h)) for (let k = 0; k + 1 < h.length; k += 2) live[String(h[k])] = String(h[k + 1]);
      else if (h && typeof h === 'object') Object.assign(live, h);
    }
    return { room, live };
  }
}

/** Removes spaces/quotes people paste by accident; returns undefined for empty values. */
const cleanEnv = (v: string | undefined): string | undefined => {
  const s = v?.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  return s ? s : undefined;
};

/** Accepts `abc.upstash.io`, `https://abc.upstash.io/`, or the TCP string `rediss://default:pw@abc.upstash.io:6379`. */
export function normalizeRestUrl(raw: string): string | null {
  const u = raw.trim();
  try {
    if (/^rediss?:\/\//i.test(u)) {
      const host = new URL(u.replace(/^rediss?:\/\//i, 'https://')).hostname;
      return host ? `https://${host}` : null; // TCP string: the REST API lives on the same host over https
    }
    const parsed = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`);
    return parsed.hostname ? parsed.origin : null; // keeps an explicit http:// or port (local emulators)
  } catch {
    return null;
  }
}

/** Picks the Redis from env vars (Upstash directly, or the Vercel Marketplace / legacy KV names). */
export function storeFromEnv(env: Record<string, string | undefined>): RoomStore | null {
  const url = cleanEnv(env.UPSTASH_REDIS_REST_URL) ?? cleanEnv(env.KV_REST_API_URL);
  const token = cleanEnv(env.UPSTASH_REDIS_REST_TOKEN) ?? cleanEnv(env.KV_REST_API_TOKEN);
  const base = url ? normalizeRestUrl(url) : null;
  return base && token ? new UpstashStore(base, token) : null;
}
