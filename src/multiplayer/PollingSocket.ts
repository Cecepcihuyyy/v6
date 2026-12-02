/**
 * PollingSocket: a socket-shaped client (`ClientSocketLike`) that talks to the stateless `/api/class`
 * endpoint with plain HTTPS requests. ClassClient, ClassNetworkBridge and the whole UI keep working unchanged.
 *
 *  - No long-lived connection -> works on Vercel/Netlify and never hits a max-duration cut-off.
 *  - One poll loop: sends the latest telemetry + cursors, receives state / poses / one-off events.
 *    The server decides the next poll delay (1 s in lobby/exam/teacher, 3 s while exploring).
 *  - Your identity is a random secret token; the server derives a public id from it. A dropped phone or a
 *    flaky network simply resumes on the next successful poll.
 */
import type { ClientSocketLike } from './ClassClient';
import type { PlayerPublic, RoomSnapshot, Telemetry } from './protocol';

export const CONNECTION_ERROR =
  'Koneksi ke server kelas bermasalah. Periksa internet Anda, lalu coba lagi.';

type Handler = (...args: any[]) => void;
type FetchLike = (url: string, init: any) => Promise<{ status: number; json(): Promise<any> }>;

export interface PollingOptions {
  endpoint?: string;
  fetchFn?: FetchLike;
  token?: string;
  /** Network request timeout. */
  requestTimeoutMs?: number;
  /** Wait between retries of a failed request (ms). Tests pass 0. */
  retryDelayMs?: (attempt: number) => number;
  /** Delay before the first poll after join/create (ms). */
  firstPollDelayMs?: number;
  /** Random delay before sending queued events, so a whole class does not hit the server in the same instant. */
  queueJitterMs?: number;
}

const randomToken = (): string => {
  const c = (globalThis as any).crypto;
  if (c?.getRandomValues) {
    return Array.from(c.getRandomValues(new Uint8Array(16)) as Uint8Array, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
};

// Requests that can be repeated safely when the answer got lost.
const RETRY_SAFE = new Set([
  'room:join', 'clock:ping', 'teacher:configure', 'teacher:freeze', 'teacher:forceExam', 'teacher:results',
  'student:enterExam', 'student:submitExam', 'teacher:start', 'teacher:end',
]);
// Fire-and-forget events: queued and re-sent in order until the server has them.
const QUEUED = new Set(['student:questComplete', 'student:cutsceneDone']);

export class PollingSocket implements ClientSocketLike {
  connected = false;
  playerId: string | null = null;
  code: string | null = null;

  private readonly endpoint: string;
  private readonly fetchFn: FetchLike;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly retryDelay: (n: number) => number;
  private readonly firstPollDelay: number;
  private readonly queueJitter: number;
  private handlers = new Map<string, Set<Handler>>();
  private ver = 0;
  private cursor = 0;
  private lastState: RoomSnapshot | null = null;
  private lastNow = 0;
  private latestT: Telemetry | null = null;
  private isTeacher = false;
  private nextMs = 1000;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pollInFlight = false;
  private stopped = false;
  private queue: Array<{ a: string; p: unknown }> = [];
  private flushing = false;
  private offVisibility: (() => void) | null = null;

  constructor(opts: PollingOptions = {}) {
    this.endpoint = opts.endpoint ?? '/api/class';
    this.fetchFn = opts.fetchFn ?? ((u, i) => (globalThis as any).fetch(u, i));
    this.token = opts.token ?? randomToken();
    this.timeoutMs = opts.requestTimeoutMs ?? 10_000;
    this.retryDelay = opts.retryDelayMs ?? ((n) => 400 * (n + 1));
    this.firstPollDelay = opts.firstPollDelayMs ?? 250;
    this.queueJitter = opts.queueJitterMs ?? 700;
  }

  // --- ClientSocketLike ------------------------------------------------------------------------
  on(event: string, handler: Handler): this {
    let set = this.handlers.get(event);
    if (!set) this.handlers.set(event, (set = new Set()));
    set.add(handler);
    return this;
  }
  once(event: string, handler: Handler): this {
    const wrap: Handler = (...a) => { this.off(event, wrap); handler(...a); };
    return this.on(event, wrap);
  }
  off(event: string, handler?: Handler): this {
    if (!handler) this.handlers.delete(event); else this.handlers.get(event)?.delete(handler);
    return this;
  }
  private fire(event: string, ...args: unknown[]): void {
    for (const h of [...(this.handlers.get(event) ?? [])]) {
      try { h(...args); } catch (e) { console.error('[class] handler failed', event, e); }
    }
  }

  emit(ev: string, ...args: any[]): this {
    if (this.stopped) return this;
    const ack: Handler | undefined = typeof args[args.length - 1] === 'function' ? args.pop() : undefined;
    const payload = args[0];
    switch (ev) {
      case 'student:telemetry':
        this.latestT = payload as Telemetry;
        return this;
      case 'clock:ping':
        // A failed sample is simply not acked: ClassClient's own timeout skips it.
        void this.request('clock:ping', undefined, 1).then((r) => { if (r.ok) ack?.(r.data); });
        return this;
      case 'room:create':
        void this.request(ev, payload, 0).then((r) => {
          if (r.ok) { this.code = r.data.code; this.playerId = r.data.playerId; this.isTeacher = true; this.startPolling(); }
          ack?.(r);
        });
        return this;
      case 'room:join':
        void this.request(ev, payload, 2, String(payload?.code ?? '')).then((r) => {
          if (r.ok) { this.code = String(payload.code); this.playerId = r.data.playerId; this.startPolling(); }
          ack?.(r);
        });
        return this;
      case 'room:leave':
        if (this.code) void this.request(ev, undefined, 0).catch(() => undefined);
        return this;
      default:
        break;
    }
    if (QUEUED.has(ev)) { this.queue.push({ a: ev, p: payload }); void this.flush(); return this; }
    void this.request(ev, payload, RETRY_SAFE.has(ev) ? 2 : 0).then((r) => ack?.(r));
    return this;
  }

  disconnect(): this {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.offVisibility?.();
    this.offVisibility = null;
    if (this.connected) { this.connected = false; this.fire('disconnect'); }
    this.handlers.clear();
    return this;
  }

  /** One round trip to confirm the server is reachable (and configured); throws with the server's message. */
  async probe(): Promise<void> {
    const r = await this.request('clock:ping', undefined, 1);
    if (!r.ok) throw new Error(r.error);
    this.connected = true;
  }

  // --- requests --------------------------------------------------------------------------------
  private async post(body: Record<string, unknown>): Promise<{ status: number; json: any }> {
    const AC = (globalThis as any).AbortController as (new () => AbortController) | undefined;
    const ctrl = AC ? new AC() : null;
    const t = setTimeout(() => ctrl?.abort(), this.timeoutMs);
    try {
      const res = await this.fetchFn(this.endpoint, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: ctrl?.signal, cache: 'no-store',
      });
      let json: any = null;
      try { json = await res.json(); } catch { /* not JSON */ }
      return { status: res.status, json };
    } finally {
      clearTimeout(t);
    }
  }

  /** Sends one action. Resolves with the server's Ack envelope; network failure becomes `{ok:false}`. */
  private async request(a: string, p: unknown, retries: number, codeOverride?: string): Promise<any> {
    for (let attempt = 0; ; attempt++) {
      try {
        const { status, json } = await this.post({ a, code: codeOverride ?? this.code, token: this.token, p });
        if (json && typeof json.ok === 'boolean') {
          if (json.gone) this.handleGone(String(json.error ?? ''));
          if (!json.ok && status === 503 && !json.gone && attempt < retries) { await this.sleep(this.retryDelay(attempt)); continue; }
          return json;
        }
        throw new Error('bad response');
      } catch {
        if (attempt >= retries) return { ok: false, error: CONNECTION_ERROR };
        await this.sleep(this.retryDelay(attempt));
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
  }

  /** Re-sends queued fire-and-forget events (quest done, cutscene done) until the server confirms them. */
  private async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      while (this.queue.length > 0 && !this.stopped && this.code) {
        const item = this.queue[0];
        if (this.queueJitter > 0) await this.sleep(Math.random() * this.queueJitter);
        const r = await this.request(item.a, item.p, 0);
        // Keep the event queued while the network is down or the server is merely busy.
        if (!r.ok && !r.gone && (r.error === CONNECTION_ERROR || r.busy)) {
          setTimeout(() => void this.flush(), Math.max(50, this.retryDelay(3)));
          return;
        }
        this.queue.shift();
        this.schedule(0); // events change what the student sees next (e.g. the exam portal): don't wait a full cycle
      }
    } finally {
      this.flushing = false;
    }
  }

  // --- polling ---------------------------------------------------------------------------------
  private startPolling(): void {
    if (this.timer || this.stopped) return;
    this.schedule(this.firstPollDelay);
    const doc = (globalThis as any).document;
    if (doc?.addEventListener) {
      const onVisible = () => { if (doc.visibilityState === 'visible') this.schedule(0); };
      doc.addEventListener('visibilitychange', onVisible);
      (globalThis as any).addEventListener?.('online', onVisible);
      this.offVisibility = () => {
        doc.removeEventListener('visibilitychange', onVisible);
        (globalThis as any).removeEventListener?.('online', onVisible);
      };
    }
  }

  /** Runs one poll right now (wake-up from a hidden tab, and deterministic tests). */
  async pollNow(): Promise<void> { await this.pollOnce(); }

  private schedule(ms: number): void {
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.pollOnce(), ms);
    (this.timer as any)?.unref?.(); // Node (tests): never keep the process alive just for polling
  }

  private async pollOnce(): Promise<void> {
    if (this.stopped || !this.code || this.pollInFlight) return;
    this.pollInFlight = true;
    try {
      const me = this.lastState?.players.find((p) => p.id === this.playerId);
      const space = this.isTeacher ? 'T' : me?.space;
      const { status, json } = await this.post({
        a: 'poll', code: this.code, token: this.token, ver: this.ver, cursor: this.cursor,
        t: this.isTeacher ? null : this.latestT, sp: space,
        // Exploring students see nobody, so they skip reading everybody's poses (saves server load).
        np: !this.isTeacher && (space === 'BAGHDAD' || space === 'CUTSCENE') ? true : undefined,
      });
      if (!json || typeof json.ok !== 'boolean') throw new Error('bad response ' + status);
      if (!json.ok) {
        if (json.gone) { this.handleGone(String(json.error ?? '')); return; }
        throw new Error(String(json.error ?? 'server error'));
      }
      this.apply(json.data);
      this.failures = 0;
      this.markUp();
    } catch {
      this.failures++;
      if (this.failures >= 2) this.markDown();
    } finally {
      this.pollInFlight = false;
      if (!this.stopped && this.code) {
        this.schedule(this.failures === 0 ? this.nextMs : Math.min(5000, 800 * 2 ** Math.min(this.failures, 3)));
      }
    }
  }

  private apply(d: {
    ver: number; state?: RoomSnapshot; poses?: PlayerPublic[]; now: number; nextMs?: number;
    events?: Array<{ seq: number; ev: string; args: unknown[] }>;
  }): void {
    this.lastNow = d.now;
    this.ver = Math.max(this.ver, d.ver);
    this.nextMs = Math.min(10_000, Math.max(500, d.nextMs ?? 1000));
    if (d.state) this.applyState(d.state);
    for (const e of d.events ?? []) {
      if (e.seq <= this.cursor) continue;
      this.cursor = e.seq;
      this.fire(e.ev, ...e.args);
    }
    if (d.poses) this.fire('room:poses', { t: d.now, players: d.poses });
  }

  /** `room:state` carries the leaderboard, cutscene instant and phase, so those one-off events are derived. */
  private applyState(s: RoomSnapshot): void {
    const prev = this.lastState;
    this.lastState = s;
    this.fire('room:state', s);
    if (prev) {
      if (s.cutsceneStartAt !== null && s.cutsceneStartAt !== prev.cutsceneStartAt) {
        this.fire('session:cutscene', { startAt: s.cutsceneStartAt, serverNow: this.lastNow });
      }
      if (s.phase === 'ENDED' && prev.phase !== 'ENDED') this.fire('session:ended');
    }
    if (JSON.stringify(prev?.leaderboard ?? []) !== JSON.stringify(s.leaderboard)) this.fire('leaderboard:update', s.leaderboard);
  }

  private markUp(): void {
    if (!this.connected) { this.connected = true; this.fire('connect'); }
  }
  private markDown(): void {
    if (this.connected) { this.connected = false; this.fire('disconnect'); }
  }

  private handleGone(reason: string): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.offVisibility?.();
    this.markDown();
    this.fire('room:closed', reason || 'Sesi kelas berakhir.');
  }
}
