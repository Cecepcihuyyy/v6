/**
 * ClassClient: typed wrapper over a Socket.io client socket. Depends only on `ClientSocketLike`
 * so it can be unit-tested with a fake and so `socket.io-client` is loaded lazily (solo play never pays for it).
 */
import type { ResultRow } from '../shared/resultsCsv';
import { estimateClockOffset, serverToLocal, type ClockSample } from './clockSync';
import {
  TELEMETRY_INTERVAL_MS,
  type Ack, type AvatarId, type ClassConfig, type ClientToServerEvents, type LeaderboardEntry,
  type PlayerPublic, type RoomSnapshot, type ScoreBreakdown, type ServerToClientEvents, type Telemetry,
} from './protocol';

export interface ClientSocketLike {
  connected: boolean;
  on(event: string, handler: (...args: any[]) => void): unknown;
  off?(event: string, handler?: (...args: any[]) => void): unknown;
  emit(event: string, ...args: any[]): unknown;
  disconnect(): unknown;
}

export interface ClassClientEvents {
  state: RoomSnapshot;
  poses: { t: number; players: PlayerPublic[] };
  /** startAt already converted to the local clock (performance of Date.now()). */
  cutscene: { startAtLocal: number };
  leaderboard: LeaderboardEntry[];
  ended: void;
  forceExam: void;
  closed: string;
  connection: { connected: boolean };
}

type Listener<T> = (p: T) => void;

export class ClassClient {
  private listeners = new Map<string, Set<Listener<any>>>();
  private clockOffset = 0;
  playerId: string | null = null;
  code: string | null = null;
  snapshot: RoomSnapshot | null = null;

  constructor(
    private readonly socket: ClientSocketLike,
    private readonly nowFn: () => number = Date.now,
    private readonly ackTimeoutMs = 8000
  ) {
    socket.on('room:state', (s: RoomSnapshot) => { this.snapshot = s; this.emit('state', s); });
    socket.on('room:poses', (p: ClassClientEvents['poses']) => this.emit('poses', p));
    socket.on('session:cutscene', (p: { startAt: number }) =>
      this.emit('cutscene', { startAtLocal: serverToLocal(p.startAt, this.clockOffset) }));
    socket.on('leaderboard:update', (lb: LeaderboardEntry[]) => this.emit('leaderboard', lb));
    socket.on('session:ended', () => this.emit('ended', undefined));
    socket.on('exam:force', () => this.emit('forceExam', undefined));
    socket.on('room:closed', (r: string) => this.emit('closed', r));
    socket.on('connect', () => this.emit('connection', { connected: true }));
    socket.on('disconnect', () => this.emit('connection', { connected: false }));
  }

  get offsetMs(): number { return this.clockOffset; }
  get isConnected(): boolean { return this.socket.connected; }
  serverNow(): number { return this.nowFn() + this.clockOffset; }

  on<K extends keyof ClassClientEvents>(ev: K, cb: Listener<ClassClientEvents[K]>): () => void {
    let set = this.listeners.get(ev);
    if (!set) this.listeners.set(ev, (set = new Set()));
    set.add(cb);
    return () => { set!.delete(cb); };
  }

  private emit<K extends keyof ClassClientEvents>(ev: K, payload: ClassClientEvents[K]): void {
    this.listeners.get(ev)?.forEach((cb) => cb(payload));
  }

  /** Emit with an ack that resolves/rejects; times out so UI never hangs. */
  private request<T>(ev: keyof ClientToServerEvents, ...args: unknown[]): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server tidak merespons.')), this.ackTimeoutMs);
      this.socket.emit(ev as string, ...args, (r: Ack<T>) => {
        clearTimeout(timer);
        if (r && r.ok) resolve(r.data);
        else reject(new Error(r && !r.ok ? r.error : 'Respons tidak valid.'));
      });
    });
  }

  /** `clock:ping` acks with a bare number (not an Ack envelope). */
  private ping(sentAt: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('ping timeout')), 2000);
      this.socket.emit('clock:ping', sentAt, (serverNow: number) => {
        clearTimeout(timer);
        resolve(serverNow);
      });
    });
  }

  /** Measure offset (server - client) with a few pings; keeps the lowest-RTT sample. */
  async calibrateClock(samples = 5): Promise<number> {
    const got: ClockSample[] = [];
    for (let i = 0; i < samples; i++) {
      const sentAt = this.nowFn();
      try {
        const serverNow = await this.ping(sentAt);
        got.push({ sentAt, serverNow, receivedAt: this.nowFn() });
      } catch { /* skip lost sample */ }
    }
    this.clockOffset = estimateClockOffset(got);
    return this.clockOffset;
  }

  async createRoom(teacherName: string, config?: Partial<ClassConfig>) {
    const r = await this.request<{ code: string; playerId: string }>('room:create', { teacherName, config });
    this.playerId = r.playerId; this.code = r.code;
    return r;
  }

  async join(code: string, name: string, avatar: AvatarId) {
    const r = await this.request<{ playerId: string; snapshot: RoomSnapshot }>('room:join', { code, name, avatar });
    this.playerId = r.playerId; this.code = code; this.snapshot = r.snapshot;
    return r;
  }

  configure(cfg: Partial<ClassConfig>) { return this.request<null>('teacher:configure', cfg); }
  start() { return this.request<{ startAt: number }>('teacher:start'); }
  end() { return this.request<null>('teacher:end'); }
  freeze(frozen: boolean) { return this.request<null>('teacher:freeze', { frozen }); }
  forceExam(studentId?: string) { return this.request<{ count: number }>('teacher:forceExam', { studentId }); }
  results() { return this.request<ResultRow[]>('teacher:results'); }
  enterExam() { return this.request<{ startedAt: number; endsAt: number }>('student:enterExam'); }
  submitExam(answers: Array<number | null>, tabSwitches: number) {
    return this.request<{ breakdown: ScoreBreakdown; rank: number }>('student:submitExam', { answers, tabSwitches });
  }
  sendTelemetry(t: Telemetry): void { this.socket.emit('student:telemetry', t); }
  questComplete(questId: string): void { this.socket.emit('student:questComplete', { questId }); }
  cutsceneDone(): void { this.socket.emit('student:cutsceneDone'); }

  leave(): void {
    try { this.socket.emit('room:leave'); } catch { /* ignore */ }
    this.socket.disconnect();
    this.listeners.clear();
  }
}

export { TELEMETRY_INTERVAL_MS };
export type { ServerToClientEvents };

const CONNECT_ERROR =
  'Tidak dapat terhubung ke server kelas. Periksa koneksi internet; jika baru dibuka, server gratis butuh ±1 menit untuk bangun. Coba lagi.';

/**
 * Production connector. Default transport is plain HTTPS polling against `/api/class` (the serverless API that
 * ships with this project: Vercel or Netlify alone is enough). Socket.io stays available for a dedicated
 * server: set VITE_CLASS_TRANSPORT=socket (and VITE_CLASS_SERVER_URL for a remote server).
 */
export async function connectClassServer(url?: string): Promise<ClassClient> {
  // Written literally so Vite can inline these at build time.
  const transport: string | undefined = import.meta.env?.VITE_CLASS_TRANSPORT;
  if (!url && transport !== 'socket') {
    const { PollingSocket } = await import('./PollingSocket');
    const api: string | undefined = import.meta.env?.VITE_CLASS_API_URL;
    const socket = new PollingSocket({ endpoint: api ? api.replace(/\/+$/, '') : '/api/class' });
    try {
      await socket.probe();
    } catch (e) {
      socket.disconnect();
      throw new Error(e instanceof Error && e.message ? e.message : CONNECT_ERROR_HTTP);
    }
    const client = new ClassClient(socket as unknown as ClientSocketLike);
    await client.calibrateClock(3);
    return client;
  }
  return connectSocketIo(url);
}

const CONNECT_ERROR_HTTP = 'Tidak dapat terhubung ke server kelas. Periksa koneksi internet lalu coba lagi.';

async function connectSocketIo(url?: string): Promise<ClassClient> {
  const { io } = await import('socket.io-client');
  const envUrl: string | undefined = import.meta.env?.VITE_CLASS_SERVER_URL;
  const socket = io(url ?? (envUrl ? envUrl.replace(/\/+$/, '') : undefined), {
    transports: ['websocket', 'polling'], reconnection: true, timeout: 8000,
  });
  await new Promise<void>((resolve, reject) => {
    if (socket.connected) return resolve();
    const t = setTimeout(() => { socket.disconnect(); reject(new Error(CONNECT_ERROR)); }, 8000);
    socket.once('connect', () => { clearTimeout(t); resolve(); });
    socket.once('connect_error', () => { clearTimeout(t); socket.disconnect(); reject(new Error(CONNECT_ERROR)); });
  });
  const client = new ClassClient(socket as unknown as ClientSocketLike);
  await client.calibrateClock();
  return client;
}
