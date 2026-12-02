/**
 * Socket.io adapter. Depends only on the minimal structural interfaces below, so it can be tested with
 * fake sockets and the real `socket.io` Server satisfies them.
 */
import { ClassroomCore, type CoreOptions, type Sink } from './classroomCore';
import {
  TELEMETRY_INTERVAL_MS,
  type ClientToServerEvents, type ServerToClientEvents,
} from '../src/multiplayer/protocol';

export interface MinimalSocket {
  id: string;
  on(event: string, handler: (...args: any[]) => void): unknown;
  emit(event: string, ...args: any[]): unknown;
}
export interface MinimalServer {
  on(event: 'connection', handler: (socket: MinimalSocket) => void): unknown;
}

type Handler = (...args: any[]) => void;
const isFn = (f: unknown): f is Handler => typeof f === 'function';

export interface AdapterHandle {
  core: ClassroomCore;
  stop(): void;
}

export function attachClassroom(
  io: MinimalServer,
  opts: CoreOptions & { tickMs?: number; autoTick?: boolean } = {}
): AdapterHandle {
  const sockets = new Map<string, MinimalSocket>();
  const sink: Sink = {
    send(connId, ev, ...args) {
      sockets.get(connId)?.emit(ev, ...args);
    },
  };
  const core = new ClassroomCore(sink, opts);

  io.on('connection', (socket) => {
    sockets.set(socket.id, socket);
    const id = socket.id;
    const C = <K extends keyof ClientToServerEvents>(ev: K, fn: Handler) =>
      socket.on(ev, (...args: any[]) => {
        try { fn(...args); } catch (e) { console.error(`[classroom] ${String(ev)} failed`, e); }
      });
    // Safe ack: ignore clients that didn't pass a callback.
    const ackOf = (a: unknown): ((r: unknown) => void) => (isFn(a) ? a : () => {});

    C('room:create', (p: any, ack: unknown) => ackOf(ack)(core.createRoom(id, String(p?.teacherName ?? ''), p?.config)));
    C('room:join', (p: any, ack: unknown) => ackOf(ack)(core.join(id, String(p?.code ?? ''), String(p?.name ?? ''), p?.avatar)));
    C('room:leave', () => core.disconnect(id));
    C('teacher:configure', (p: any, ack: unknown) => ackOf(ack)(core.configure(id, p ?? {})));
    C('teacher:start', (ack: unknown) => ackOf(ack)(core.start(id)));
    C('teacher:end', (ack: unknown) => ackOf(ack)(core.end(id)));
    C('teacher:freeze', (p: any, ack: unknown) => ackOf(ack)(core.freeze(id, p?.frozen === true)));
    C('teacher:forceExam', (p: any, ack: unknown) =>
      ackOf(ack)(core.forceExam(id, typeof p?.studentId === 'string' ? p.studentId : undefined)));
    C('teacher:results', (ack: unknown) => ackOf(ack)(core.results(id)));
    C('student:telemetry', (t: any) => core.telemetry(id, t));
    C('student:questComplete', (p: any) => core.questComplete(id, String(p?.questId ?? '')));
    C('student:cutsceneDone', () => core.cutsceneDone(id));
    C('student:enterExam', (ack: unknown) => ackOf(ack)(core.enterExam(id)));
    C('student:submitExam', (p: any, ack: unknown) =>
      ackOf(ack)(core.submitExam(id, p?.answers, Number(p?.tabSwitches ?? 0))));
    C('clock:ping', (_sentAt: unknown, ack: unknown) => ackOf(ack)((opts.now ?? Date.now)()));

    socket.on('disconnect', () => {
      core.disconnect(id);
      sockets.delete(id);
    });
  });

  let timers: ReturnType<typeof setInterval>[] = [];
  if (opts.autoTick !== false) {
    timers = [
      setInterval(() => core.tick(), opts.tickMs ?? TELEMETRY_INTERVAL_MS),
      setInterval(() => core.sweep(), 30_000),
    ];
  }
  return { core, stop: () => timers.forEach(clearInterval) };
}

// Re-export for convenience of server entry.
export type { ServerToClientEvents };
