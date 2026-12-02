/**
 * Stateless HTTP host for the classroom: one endpoint (`POST /api/class`) that runs on Vercel Functions,
 * Netlify Functions or Express. No long-lived connections, so there is no 5/15-minute cut-off: a class can
 * run as long as the room lives in the store (12 h, refreshed on every change).
 *
 * Every request: load the room from the RoomStore -> `ClassroomCore` (the very same game rules as the
 * socket server) -> act -> save with compare-and-set. Poses/presence live in a separate hash so the
 * ~1 request/second/student of telemetry never conflicts with real game events.
 */
import { createHash } from 'node:crypto';
import {
  ClassroomCore, sanitizeTelemetry,
  type LiveEntry, type RoomDoc, type Sink,
} from '../classroomCore';
import {
  fail, isValidRoomCode, ok, ROOM_CODE_LENGTH,
  type Ack, type PlayerPublic, type RoomSnapshot, type ServerToClientEvents, type SpaceId,
} from '../../src/multiplayer/protocol';
import { decodeRoom, encodeRoom, ROOM_TTL_SEC, type RoomStore } from './store';

export interface HttpHostOptions {
  store: RoomStore;
  now?: () => number;
  random?: () => number;
  /** No poll for this long -> the member is shown as disconnected (keeps the seat). */
  staleMs?: number;
  /** Disconnected lobby students are removed after this long. */
  lobbyDropMs?: number;
  /** Delay between "Mulai" and the shared cutscene instant; must exceed one poll interval. */
  cutsceneLeadMs?: number;
  maxAttempts?: number;
  /** Pause between compare-and-set retries (ms); tests pass 0. */
  retryDelayMs?: (attempt: number) => number;
}

export interface HttpReply { status: number; body: unknown }

interface OutEvent { seq: number; ev: string; args: unknown[] }
interface Stored { room: RoomDoc; outbox: Record<string, OutEvent[]>; seq: number }

/** Events that must be delivered exactly once (everything else is derived from the room state). */
const OUTBOX_EVENTS = new Set<keyof ServerToClientEvents>(['session:cutscene', 'exam:force']);
const OUTBOX_CAP = 12;

interface Body {
  a?: unknown; code?: unknown; token?: unknown; p?: any;
  /** poll */ ver?: unknown; cursor?: unknown; t?: unknown; sp?: unknown; np?: unknown;
}

const asNum = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const SPACES: ReadonlyArray<SpaceId> = ['LOBBY', 'CUTSCENE', 'BAGHDAD', 'EXAM'];

export function createClassHost(options: HttpHostOptions) {
  const { store } = options;
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const staleMs = options.staleMs ?? 25_000;
  const lobbyDropMs = options.lobbyDropMs ?? 5 * 60_000;
  const lead = options.cutsceneLeadMs ?? 3500;
  const maxAttempts = options.maxAttempts ?? 12;
  // Exponential backoff with full jitter: a whole class finishing the cutscene in the same second still resolves
  // within a couple of seconds, instead of everybody retrying in lock-step.
  const retryDelay = options.retryDelayMs ?? ((n) => random() * Math.min(800, 20 * 2 ** n));
  const sleep = (ms: number) => (ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve());

  const newCore = (events: Array<{ to: string; ev: string; args: unknown[] }>) => {
    const sink: Sink = {
      send(to, ev, ...args) {
        if (OUTBOX_EVENTS.has(ev)) events.push({ to, ev, args });
      },
    };
    return new ClassroomCore(sink, { now, random, cutsceneLeadMs: lead });
  };

  /** Public id derived from the player's secret token: ids are broadcast, tokens never are. */
  const playerId = (token: string, code: string) =>
    'p' + createHash('sha256').update(`${token}|${code}`).digest('hex').slice(0, 15);

  const parseLive = (raw: Record<string, string>): Record<string, LiveEntry> => {
    const out: Record<string, LiveEntry> = {};
    for (const [id, v] of Object.entries(raw)) {
      try { out[id] = JSON.parse(v) as LiveEntry; } catch { /* ignore corrupt entry */ }
    }
    return out;
  };

  const liveEntry = (b: Body, isTeacher: boolean): LiveEntry => {
    const t = isTeacher ? null : sanitizeTelemetry(b.t);
    const space = isTeacher ? 'T' : SPACES.includes(b.sp as SpaceId) ? (b.sp as SpaceId) : 'LOBBY';
    return {
      x: t?.x ?? 0, y: t?.y ?? 0, z: t?.z ?? 0, yaw: t?.yaw ?? 0, interiorId: t?.interiorId ?? null,
      district: t?.district ?? '', activity: t?.activity ?? 'EXPLORING', space, at: now(),
    };
  };

  type WithRoomResult<T> =
    | { kind: 'gone' } | { kind: 'busy' }
    | { kind: 'ok'; value: T; ver: number; core: ClassroomCore; stored: Stored };

  /**
   * Load -> run `fn` on a fresh core -> save if anything changed (compare-and-set, retried on conflict).
   * `fn` may run more than once, so it must derive everything from the state it is given.
   */
  async function withRoom<T>(
    code: string,
    o: { self?: { id: string; value: string }; wantLive: boolean },
    fn: (core: ClassroomCore, live: Record<string, LiveEntry>) => T
  ): Promise<WithRoomResult<T>> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const { room, live } = await store.read(code, { self: o.self, wantLive: o.wantLive });
      if (room === null) return { kind: 'gone' };
      const dec = decodeRoom(room);
      if (!dec) return { kind: 'gone' };
      const stored = JSON.parse(dec.json) as Stored;
      const liveEntries = parseLive(live);
      const events: Array<{ to: string; ev: string; args: unknown[] }> = [];
      const core = newCore(events);
      core.importRoom(stored.room, liveEntries);
      const baseline = JSON.stringify(core.exportRoom(code));
      const value = fn(core, liveEntries);
      const after = core.exportRoom(code)!;
      if (events.length === 0 && JSON.stringify(after) === baseline) {
        return { kind: 'ok', value, ver: dec.ver, core, stored };
      }
      const next: Stored = { room: after, outbox: stored.outbox, seq: stored.seq };
      const members = new Set([after.teacherId, ...after.players.map((p) => p.id)]);
      for (const e of events) {
        if (!members.has(e.to)) continue;
        const list = (next.outbox[e.to] ??= []);
        list.push({ seq: ++next.seq, ev: e.ev, args: e.args });
        if (list.length > OUTBOX_CAP) list.splice(0, list.length - OUTBOX_CAP);
      }
      const res = await store.cas(code, dec.ver, encodeRoom(dec.ver + 1, JSON.stringify(next)), ROOM_TTL_SEC);
      if (res === 'missing') return { kind: 'gone' };
      if (res === 'ok') return { kind: 'ok', value, ver: dec.ver + 1, core, stored: next };
      await sleep(retryDelay(attempt));
    }
    return { kind: 'busy' };
  }

  const reply = (body: unknown, status = 200): HttpReply => ({ status, body });
  const gone = (error = 'Kelas tidak ditemukan atau sudah berakhir.'): HttpReply =>
    reply({ ok: false, error, gone: true });
  const busy = (): HttpReply => reply({ ok: false, busy: true, error: 'Server sedang sibuk, coba lagi sebentar.' }, 503);

  /** Marks members without a recent heartbeat as disconnected (and drops long-gone lobby students). */
  function sweepStale(core: ClassroomCore, code: string, live: Record<string, LiveEntry>, selfId: string): void {
    const t = now();
    const phase = core.snapshotOf(code)?.phase;
    for (const m of core.membersOf(code)) {
      if (m.id === selfId) continue;
      const seen = live[m.id]?.at;
      if (seen === undefined && m.role === 'TEACHER') continue; // teacher heartbeat not recorded yet
      const age = t - (seen ?? m.since);
      if (m.connected && age > staleMs) core.markStale(m.id);
      else if (!m.connected && m.role === 'STUDENT' && phase === 'LOBBY' && age > lobbyDropMs) core.disconnect(m.id);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------------------------
  async function create(b: Body): Promise<HttpReply> {
    const token = String(b.token);
    const name = String(b.p?.teacherName ?? '');
    for (let i = 0; i < 20; i++) {
      const code = String(Math.floor(random() * 10 ** ROOM_CODE_LENGTH)).padStart(ROOM_CODE_LENGTH, '0');
      const id = playerId(token, code);
      const events: Array<{ to: string; ev: string; args: unknown[] }> = [];
      const core = newCore(events);
      const r = core.createRoom(id, name, b.p?.config, code);
      if (!r.ok) return reply(r);
      const stored: Stored = { room: core.exportRoom(code)!, outbox: {}, seq: 0 };
      if (await store.create(code, encodeRoom(1, JSON.stringify(stored)), ROOM_TTL_SEC)) {
        await store.read(code, { self: { id, value: JSON.stringify(liveEntry({}, true)) }, wantLive: false });
        return reply({ ok: true, data: { code, playerId: id }, ver: 1 });
      }
    }
    return reply({ ok: false, error: 'Gagal membuat kode kelas, coba lagi.' });
  }

  async function join(b: Body, code: string): Promise<HttpReply> {
    const id = playerId(String(b.token), code);
    const res = await withRoom(code, { wantLive: false }, (core) =>
      core.join(id, code, String(b.p?.name ?? ''), b.p?.avatar));
    if (res.kind === 'gone') return reply({ ok: false, error: 'Kode kelas tidak ditemukan.' });
    if (res.kind === 'busy') return busy();
    return reply({ ...res.value, ver: res.ver });
  }

  async function poll(b: Body, code: string): Promise<HttpReply> {
    const id = playerId(String(b.token), code);
    // Students in BAGHDAD (nobody to see) send `np` to skip reading everybody's poses: 1 command fewer per
    // poll, which is what keeps a whole class inside Upstash's free monthly quota.
    const wantPoses = b.np !== true;
    const res = await withRoom(
      code,
      { self: { id, value: JSON.stringify(liveEntry(b, false)) }, wantLive: wantPoses },
      (core, live) => {
        if (!core.has(id)) return false;
        core.resume(id);
        // Presence can only be judged when the live entries were read.
        if (wantPoses) sweepStale(core, code, live, id);
        return true;
      }
    );
    if (res.kind === 'gone') return gone();
    if (res.kind === 'busy') return busy();
    if (!res.value) return gone('Anda tidak lagi tergabung di kelas ini. Masuk kembali dengan kode kelas.');
    const { core, stored, ver } = res;
    const role = core.roleOf(id)!;
    // Teachers always need everybody's poses; if a teacher asked with np (never does) fall back to none.
    const clientVer = asNum(b.ver, 0);
    const cursor = asNum(b.cursor, 0);
    const state: RoomSnapshot | undefined = ver > clientVer ? core.snapshotFor(id) ?? undefined : undefined;
    const poses: PlayerPublic[] | undefined = wantPoses ? core.posesFor(id) : undefined;
    const events = (stored.outbox[id] ?? []).filter((e) => e.seq > cursor);
    const snap = core.snapshotOf(code)!;
    const me = snap.players.find((p) => p.id === id);
    // Server-controlled cadence (tunable without redeploying clients). Students 2-3 s keeps a whole class inside
    // Upstash's free 500K commands/month; the teacher dashboard polls every second.
    const nextMs =
      snap.phase === 'ENDED' ? 5000
      : role === 'TEACHER' ? 1000
      : me?.space === 'BAGHDAD' ? 3000
      : 2000;
    return reply({ ok: true, data: { ver, state, poses, events, now: now(), nextMs } });
  }

  async function act(b: Body, code: string, a: string): Promise<HttpReply> {
    const id = playerId(String(b.token), code);
    const p = b.p ?? {};
    const res = await withRoom(code, { wantLive: false }, (core): Ack<unknown> | null => {
      if (!core.has(id)) return null;
      core.resume(id);
      switch (a) {
        case 'room:leave': core.disconnect(id); return ok(null);
        case 'teacher:configure': return core.configure(id, p);
        case 'teacher:start': return core.start(id);
        case 'teacher:end': return core.end(id);
        case 'teacher:freeze': return core.freeze(id, p.frozen === true);
        case 'teacher:forceExam': return core.forceExam(id, typeof p.studentId === 'string' ? p.studentId : undefined);
        case 'teacher:results': return core.results(id);
        case 'student:questComplete': core.questComplete(id, String(p.questId ?? '')); return ok(null);
        case 'student:cutsceneDone': core.cutsceneDone(id); return ok(null);
        case 'student:enterExam': return core.enterExam(id);
        case 'student:submitExam': return core.submitExam(id, p.answers, Number(p.tabSwitches ?? 0));
        default: return fail('Aksi tidak dikenal.');
      }
    });
    if (res.kind === 'gone') return gone();
    if (res.kind === 'busy') return busy();
    if (res.value === null) return gone('Anda tidak lagi tergabung di kelas ini. Masuk kembali dengan kode kelas.');
    return reply(res.value);
  }

  const ACTS = new Set([
    'room:leave', 'teacher:configure', 'teacher:start', 'teacher:end', 'teacher:freeze', 'teacher:forceExam',
    'teacher:results', 'student:questComplete', 'student:cutsceneDone', 'student:enterExam', 'student:submitExam',
  ]);

  async function handle(raw: unknown): Promise<HttpReply> {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Body;
    const a = typeof b.a === 'string' ? b.a : '';
    try {
      if (a === 'clock:ping') return reply({ ok: true, data: now() });
      if (typeof b.token !== 'string' || b.token.length < 16 || b.token.length > 80) {
        return reply({ ok: false, error: 'Permintaan tidak valid.' }, 400);
      }
      if (a === 'room:create') return await create(b);
      const code = typeof b.code === 'string' ? b.code : '';
      if (!isValidRoomCode(code)) return reply({ ok: false, error: 'Kode kelas harus 6 digit angka.' });
      if (a === 'room:join') return await join(b, code);
      if (a === 'poll') return await poll(b, code);
      if (ACTS.has(a)) return await act(b, code, a);
      return reply({ ok: false, error: 'Aksi tidak dikenal.' }, 400);
    } catch (e) {
      console.error('[classroom-http]', a, e);
      const msg = e instanceof Error ? e.message : 'Kesalahan server.';
      return reply({ ok: false, error: msg }, 503);
    }
  }

  return { handle };
}

export type ClassHost = ReturnType<typeof createClassHost>;
