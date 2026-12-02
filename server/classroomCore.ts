/**
 * ClassroomCore: all server-side session logic, transport-agnostic and fully unit-testable.
 * The Socket.io adapter (socketAdapter.ts) only translates socket events to these method calls and
 * delivers whatever the core pushes through the injected `Sink`.
 */
import type { ResultRow } from '../src/shared/resultsCsv';
import { QUESTS } from '../src/data/quests';
import {
  DEFAULT_EXAM_SECONDS, CUTSCENE_LEAD_MS, MAX_STUDENTS, ROOM_CODE_LENGTH,
  fail, ok, isValidRoomCode, sanitizeName,
  type Ack, type Activity, type AvatarId, type ClassConfig, type LeaderboardEntry, type PlayerPublic,
  type RoomSnapshot, type ScoreBreakdown, type ServerToClientEvents, type SessionPhase, type SpaceId, type Telemetry,
} from '../src/multiplayer/protocol';
import { visiblePeersForStudent, visiblePeersForTeacher } from '../src/multiplayer/visibility';
import {
  computeFinalScore, computeQuestScore, computeSpeedScore, gradeHotsExam, rankEntries,
} from '../src/shared/classScoring';
import { HOTS_QUESTION_IDS, getHotsQuestions } from '../src/shared/hotsQuestions';

export interface Sink {
  send<E extends keyof ServerToClientEvents>(connId: string, ev: E, ...args: Parameters<ServerToClientEvents[E]>): void;
}

export interface CoreOptions {
  now?: () => number;
  random?: () => number;
  /** Max telemetry rate per player (ms between accepted packets). */
  minTelemetryGapMs?: number;
  /** Rooms with nobody connected are dropped after this long. */
  emptyRoomTtlMs?: number;
  /** Exam submissions are still accepted this long after the timer ends. */
  examGraceMs?: number;
  /** Delay between "start" and the shared cutscene instant (HTTP polling needs more than sockets). */
  cutsceneLeadMs?: number;
}

/** Plain-JSON copy of a room (what the stateless HTTP host stores). Poses are NOT part of it. */
export interface PlayerDoc {
  id: string; name: string; avatar: AvatarId; space: SpaceId; activity: Activity; district: string;
  completed: string[]; connected: boolean; joinedAt: number;
  examStartedAt: number | null; examEndsAt: number | null; forced: boolean;
  result: (ScoreBreakdown & { submittedAtMs: number; tabSwitches: number }) | null;
}
export interface RoomDoc {
  code: string; teacherId: string; teacherName: string; teacherConnected: boolean; frozenAt: number | null;
  phase: SessionPhase; config: ClassConfig; cutsceneStartAt: number | null; adventureStartedAt: number | null;
  emptySince: number | null; players: PlayerDoc[];
}
/** High-frequency data kept outside the room doc: last pose + presence timestamp. */
export interface LiveEntry {
  x: number; y: number; z: number; yaw: number; interiorId: string | null;
  district: string; activity: Activity; space: SpaceId | 'T'; at: number;
}

interface Player {
  id: string; // == connection id
  name: string;
  avatar: AvatarId;
  space: SpaceId;
  activity: Activity;
  district: string;
  pose: PlayerPublic['pose'];
  completed: Set<string>;
  connected: boolean;
  lastTelemetryAt: number;
  joinedAt: number;
  examStartedAt: number | null;
  examEndsAt: number | null;
  forced: boolean;
  result: (ScoreBreakdown & { submittedAtMs: number; tabSwitches: number }) | null;
}

interface Room {
  code: string;
  teacherId: string;
  teacherName: string;
  teacherConnected: boolean;
  frozenAt: number | null;
  phase: SessionPhase;
  config: ClassConfig;
  cutsceneStartAt: number | null;
  adventureStartedAt: number | null;
  players: Map<string, Player>;
  emptySince: number | null;
}

const MAIN_QUEST_IDS = QUESTS.filter((q) => q.type === 'main').map((q) => q.id);
const ALL_QUEST_IDS = new Set(QUESTS.map((q) => q.id));
const COORD_LIMIT = 5000;

export const defaultConfig = (): ClassConfig => ({
  requiredQuestIds: [...MAIN_QUEST_IDS],
  examSeconds: DEFAULT_EXAM_SECONDS,
  hotsQuestionIds: [...HOTS_QUESTION_IDS],
});

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const ZERO_POSE = { x: 0, y: 0, z: 0, yaw: 0, interiorId: null };

export class ClassroomCore {
  private readonly rooms = new Map<string, Room>();
  private readonly connRoom = new Map<string, { code: string; role: 'STUDENT' | 'TEACHER' }>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly minGap: number;
  private readonly emptyTtl: number;
  private readonly grace: number;
  private readonly lead: number;

  constructor(private readonly sink: Sink, opts: CoreOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.random = opts.random ?? Math.random;
    this.minGap = opts.minTelemetryGapMs ?? 40;
    this.emptyTtl = opts.emptyRoomTtlMs ?? 10 * 60_000;
    this.grace = opts.examGraceMs ?? 5_000;
    this.lead = opts.cutsceneLeadMs ?? CUTSCENE_LEAD_MS;
  }

  get roomCount(): number { return this.rooms.size; }
  hasRoom(code: string): boolean { return this.rooms.has(code); }

  // -------------------------------------------------------------------------------------------
  // Room lifecycle
  // -------------------------------------------------------------------------------------------
  createRoom(
    conn: string, teacherName: string, cfg?: Partial<ClassConfig>, forcedCode?: string
  ): Ack<{ code: string; playerId: string }> {
    if (this.connRoom.has(conn)) return fail('Sudah berada di sebuah kelas.');
    const name = sanitizeName(teacherName) || 'Guru';
    const code = forcedCode ?? this.newCode();
    if (!code) return fail('Gagal membuat kode kelas, coba lagi.');
    const room: Room = {
      code, teacherId: conn, teacherName: name, teacherConnected: true, frozenAt: null, phase: 'LOBBY',
      config: this.mergeConfig(defaultConfig(), cfg), cutsceneStartAt: null, adventureStartedAt: null,
      players: new Map(), emptySince: null,
    };
    this.rooms.set(code, room);
    this.connRoom.set(conn, { code, role: 'TEACHER' });
    this.pushState(room);
    return ok({ code, playerId: conn });
  }

  join(conn: string, code: string, name: string, avatar: AvatarId): Ack<{ playerId: string; snapshot: RoomSnapshot }> {
    const existing = this.connRoom.get(conn);
    if (existing) {
      // Idempotent retry of the same join (lost response over HTTP): hand back the current snapshot.
      const r = this.rooms.get(existing.code);
      if (existing.code === code && existing.role === 'STUDENT' && r?.players.has(conn)) {
        return ok({ playerId: conn, snapshot: this.redacted(r) });
      }
      return fail('Sudah berada di sebuah kelas.');
    }
    if (!isValidRoomCode(code)) return fail('Kode kelas harus 6 digit angka.');
    const room = this.rooms.get(code);
    if (!room) return fail('Kode kelas tidak ditemukan.');
    if (room.phase === 'ENDED') return fail('Sesi kelas sudah berakhir.');
    if (room.players.size >= MAX_STUDENTS) return fail('Kelas sudah penuh.');
    const clean = sanitizeName(name);
    if (!clean) return fail('Nama tidak boleh kosong.');
    if (avatar !== 'Student_Male' && avatar !== 'Student_Female_Hijab') return fail('Avatar tidak valid.');
    const taken = [...room.players.values()].some((p) => p.name.toLowerCase() === clean.toLowerCase());
    const finalName = taken ? `${clean} (${room.players.size + 1})` : clean;

    const late = room.phase !== 'LOBBY';
    const p: Player = {
      id: conn, name: finalName, avatar, space: late ? 'CUTSCENE' : 'LOBBY', activity: 'LOBBY', district: '',
      pose: { ...ZERO_POSE }, completed: new Set(), connected: true, lastTelemetryAt: 0, joinedAt: this.now(),
      examStartedAt: null, examEndsAt: null, forced: false, result: null,
    };
    room.players.set(conn, p);
    room.emptySince = null;
    this.connRoom.set(conn, { code, role: 'STUDENT' });
    this.pushState(room);
    if (late) {
      // Late joiner: gets their own cutscene right away.
      const startAt = this.now() + this.lead;
      this.sink.send(conn, 'session:cutscene', { startAt, serverNow: this.now() });
    }
    return ok({ playerId: conn, snapshot: this.redacted(room) });
  }

  /** Voluntary leave or socket disconnect. */
  disconnect(conn: string): void {
    const ref = this.connRoom.get(conn);
    if (!ref) return;
    this.connRoom.delete(conn);
    const room = this.rooms.get(ref.code);
    if (!room) return;
    if (ref.role === 'TEACHER') {
      room.teacherConnected = false;
    } else {
      const p = room.players.get(conn);
      if (p) {
        // Keep finished students on the leaderboard; drop the others from the roster in the lobby.
        if (room.phase === 'LOBBY' || !p.result) {
          if (room.phase === 'LOBBY') room.players.delete(conn);
          else p.connected = false;
        } else {
          p.connected = false;
        }
      }
    }
    this.markEmpty(room);
    this.pushState(room);
  }

  // -------------------------------------------------------------------------------------------
  // Teacher actions
  // -------------------------------------------------------------------------------------------
  configure(conn: string, cfg: Partial<ClassConfig>): Ack<null> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat mengubah pengaturan.');
    if (room.phase !== 'LOBBY') return fail('Pengaturan hanya dapat diubah di lobby.');
    room.config = this.mergeConfig(room.config, cfg);
    this.pushState(room);
    return ok(null);
  }

  start(conn: string): Ack<{ startAt: number }> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat memulai petualangan.');
    if (room.phase !== 'LOBBY') return fail('Petualangan sudah dimulai.');
    if (room.players.size === 0) return fail('Belum ada siswa di lobby.');
    const startAt = this.now() + this.lead;
    room.phase = 'CUTSCENE';
    room.cutsceneStartAt = startAt;
    for (const p of room.players.values()) {
      p.space = 'CUTSCENE';
      p.activity = 'LOBBY';
    }
    this.pushState(room);
    const serverNow = this.now();
    for (const p of room.players.values()) {
      if (p.connected) this.sink.send(p.id, 'session:cutscene', { startAt, serverNow });
    }
    this.sink.send(room.teacherId, 'session:cutscene', { startAt, serverNow });
    return ok({ startAt });
  }

  /** Pause / resume the whole class. Exam deadlines are pushed back by the paused duration. */
  freeze(conn: string, frozen: boolean): Ack<null> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat menjeda kelas.');
    if (room.phase === 'ENDED') return fail('Sesi sudah berakhir.');
    if (frozen === (room.frozenAt !== null)) return ok(null);
    const t = this.now();
    if (frozen) {
      room.frozenAt = t;
    } else {
      const dur = t - room.frozenAt!;
      for (const p of room.players.values()) {
        if (p.examEndsAt !== null && !p.result) {
          p.examEndsAt += dur;
          if (p.examStartedAt !== null) p.examStartedAt += dur;
        }
      }
      room.frozenAt = null;
    }
    this.pushState(room);
    return ok(null);
  }

  /** Send one student (or everybody not yet in the hall) to the exam hall, skipping the quest requirement. */
  forceExam(conn: string, studentId?: string): Ack<{ count: number }> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat memaksa ujian.');
    if (room.phase !== 'CUTSCENE' && room.phase !== 'ADVENTURE') return fail('Petualangan belum dimulai.');
    const pool = studentId ? [room.players.get(studentId)].filter((p): p is Player => !!p) : [...room.players.values()];
    const targets = pool.filter((p) => p.connected && !p.result && p.space !== 'EXAM');
    if (targets.length === 0) return fail('Tidak ada siswa yang perlu dipaksa masuk.');
    for (const p of targets) {
      p.forced = true;
      this.sink.send(p.id, 'exam:force');
    }
    return ok({ count: targets.length });
  }

  /** Teacher-only full results (incl. students who have not submitted) for CSV export. */
  results(conn: string): Ack<ResultRow[]> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat melihat hasil.');
    const ranked = new Map(this.leaderboard(room).map((e) => [e.id, e.rank]));
    const required = room.config.requiredQuestIds.length;
    const rows: ResultRow[] = [...room.players.values()].map((p) => ({
      rank: ranked.get(p.id) ?? null, name: p.name, avatar: p.avatar, questsDone: p.completed.size, questsRequired: required,
      quest: p.result?.quest ?? null, hots: p.result?.hots ?? null, speed: p.result?.speed ?? null, total: p.result?.total ?? null,
      tabSwitches: p.result?.tabSwitches ?? null,
      submittedAtIso: p.result ? new Date(p.result.submittedAtMs).toISOString() : null,
      status: !p.connected ? 'Terputus' : p.result ? 'Selesai ujian' : p.space === 'EXAM' ? 'Sedang ujian'
        : p.space === 'BAGHDAD' ? 'Menjelajah' : p.space === 'CUTSCENE' ? 'Cutscene' : 'Lobby',
    }));
    rows.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name));
    return ok(rows);
  }

  end(conn: string): Ack<null> {
    const room = this.teacherRoom(conn);
    if (!room) return fail('Hanya guru yang dapat mengakhiri sesi.');
    room.phase = 'ENDED';
    this.pushState(room);
    for (const id of this.roomConns(room)) this.sink.send(id, 'session:ended');
    return ok(null);
  }

  // -------------------------------------------------------------------------------------------
  // Student actions
  // -------------------------------------------------------------------------------------------
  telemetry(conn: string, t: Telemetry): void {
    const found = this.studentOf(conn);
    if (!found) return;
    const { p } = found;
    const now = this.now();
    if (now - p.lastTelemetryAt < this.minGap) return;
    if (![t?.x, t?.y, t?.z, t?.yaw].every(finite)) return;
    if (Math.abs(t.x) > COORD_LIMIT || Math.abs(t.y) > COORD_LIMIT || Math.abs(t.z) > COORD_LIMIT) return;
    p.lastTelemetryAt = now;
    p.pose = {
      x: t.x, y: t.y, z: t.z, yaw: t.yaw,
      interiorId: typeof t.interiorId === 'string' ? t.interiorId.slice(0, 40) : null,
    };
    if (typeof t.district === 'string') p.district = t.district.slice(0, 40);
    // Server-authoritative activity: QUEST_DONE / EXAM / FINISHED can't be overwritten by telemetry.
    if (p.activity === 'LOBBY' || p.activity === 'EXPLORING' || p.activity === 'DIALOGUE') {
      if (p.space === 'BAGHDAD' && (t.activity === 'EXPLORING' || t.activity === 'DIALOGUE')) p.activity = t.activity;
    }
  }

  cutsceneDone(conn: string): void {
    const found = this.studentOf(conn);
    if (!found) return;
    const { room, p } = found;
    if (room.phase === 'LOBBY' || room.phase === 'ENDED' || p.space !== 'CUTSCENE') return;
    p.space = 'BAGHDAD';
    p.activity = 'EXPLORING';
    if (room.phase === 'CUTSCENE') {
      room.phase = 'ADVENTURE';
      room.adventureStartedAt = this.now();
    }
    this.pushState(room);
  }

  questComplete(conn: string, questId: string): void {
    const found = this.studentOf(conn);
    if (!found) return;
    const { room, p } = found;
    if (p.space !== 'BAGHDAD' || room.phase !== 'ADVENTURE') return;
    if (typeof questId !== 'string' || !ALL_QUEST_IDS.has(questId)) return;
    if (!room.config.requiredQuestIds.includes(questId)) return;
    p.completed.add(questId);
    if (room.config.requiredQuestIds.every((id) => p.completed.has(id))) p.activity = 'QUEST_DONE';
    this.pushState(room);
  }

  enterExam(conn: string): Ack<{ startedAt: number; endsAt: number }> {
    const found = this.studentOf(conn);
    if (!found) return fail('Tidak berada di kelas.');
    const { room, p } = found;
    if (room.phase !== 'ADVENTURE') return fail('Sesi belum berada pada tahap petualangan.');
    if (p.space === 'EXAM' && p.examStartedAt !== null) {
      return ok({ startedAt: p.examStartedAt, endsAt: p.examEndsAt! });
    }
    if (room.frozenAt !== null) return fail('Kelas sedang dijeda guru.');
    if (p.space !== 'BAGHDAD') return fail('Selesaikan cutscene terlebih dahulu.');
    if (!p.forced && !room.config.requiredQuestIds.every((id) => p.completed.has(id))) return fail('Quest wajib belum selesai.');
    const startedAt = this.now();
    p.space = 'EXAM';
    p.activity = 'EXAM';
    p.pose = { ...ZERO_POSE };
    p.examStartedAt = startedAt;
    p.examEndsAt = startedAt + room.config.examSeconds * 1000;
    this.pushState(room);
    return ok({ startedAt, endsAt: p.examEndsAt });
  }

  submitExam(conn: string, answers: Array<number | null>, tabSwitches: number): Ack<{ breakdown: ScoreBreakdown; rank: number }> {
    const found = this.studentOf(conn);
    if (!found) return fail('Tidak berada di kelas.');
    const { room, p } = found;
    if (p.space !== 'EXAM' || p.examStartedAt === null) return fail('Ujian belum dimulai.');
    if (room.frozenAt !== null && !p.result) return fail('Ujian sedang dijeda guru.');
    if (!Array.isArray(answers)) return fail('Format jawaban tidak valid.');
    const rankOf = () => this.leaderboard(room).find((e) => e.id === p.id)?.rank ?? 0;
    if (p.result) {
      // Idempotent: a retry returns the original result.
      const { quest, hots, speed, total } = p.result;
      return ok({ breakdown: { quest, hots, speed, total }, rank: rankOf() });
    }
    const now = this.now();
    if (now > p.examEndsAt! + this.grace) return fail('Waktu ujian telah habis.');

    const qs = getHotsQuestions(room.config.hotsQuestionIds);
    const hots = gradeHotsExam(answers.slice(0, qs.length).map((a) => (typeof a === 'number' ? a : null)), qs).score;
    const quest = computeQuestScore([...p.completed], room.config.requiredQuestIds);
    const elapsedSec = Math.min((now - p.examStartedAt) / 1000, room.config.examSeconds);
    const speed = computeSpeedScore(elapsedSec, room.config.examSeconds, hots);
    const breakdown = computeFinalScore(quest, hots, speed);
    p.result = { ...breakdown, submittedAtMs: now, tabSwitches: finite(tabSwitches) ? Math.max(0, Math.min(999, Math.floor(tabSwitches))) : 0 };
    p.activity = 'FINISHED';
    const lb = this.leaderboard(room);
    for (const id of this.roomConns(room)) this.sink.send(id, 'leaderboard:update', lb);
    this.pushState(room);
    return ok({ breakdown, rank: rankOf() });
  }

  // -------------------------------------------------------------------------------------------
  // Periodic work
  // -------------------------------------------------------------------------------------------
  /** Called every TELEMETRY_INTERVAL_MS by the adapter: sends visibility-filtered poses. */
  tick(): void {
    const t = this.now();
    for (const room of this.rooms.values()) {
      if (room.phase === 'ENDED') continue;
      const all = [...room.players.values()].map((p) => this.toPublic(p));
      if (room.teacherConnected) {
        this.sink.send(room.teacherId, 'room:poses', { t, players: visiblePeersForTeacher(all) });
      }
      for (const viewer of all) {
        if (!viewer.connected) continue;
        const peers = visiblePeersForStudent(viewer, all);
        // Send also an empty list while in a social space so avatars of leavers get cleared.
        this.sink.send(viewer.id, 'room:poses', { t, players: peers });
      }
    }
  }

  /** Drops rooms that have been empty (nobody connected) for too long. */
  sweep(): number {
    const t = this.now();
    let n = 0;
    for (const [code, room] of this.rooms) {
      if (room.emptySince !== null && t - room.emptySince > this.emptyTtl) {
        for (const id of this.roomConns(room)) this.sink.send(id, 'room:closed', 'Sesi kedaluwarsa');
        this.rooms.delete(code);
        n++;
      }
    }
    return n;
  }

  snapshotOf(code: string): RoomSnapshot | null {
    const r = this.rooms.get(code);
    return r ? this.snapshot(r) : null;
  }

  // -------------------------------------------------------------------------------------------
  // Stateless-host support (HTTP polling on Vercel / Netlify): the room lives in an external store,
  // is loaded into a fresh core for ONE request, mutated, and exported again.
  // -------------------------------------------------------------------------------------------
  /** Plain JSON copy of a room. High-frequency pose data is deliberately excluded (see LiveEntry). */
  exportRoom(code: string): RoomDoc | null {
    const r = this.rooms.get(code);
    if (!r) return null;
    return {
      code: r.code, teacherId: r.teacherId, teacherName: r.teacherName, teacherConnected: r.teacherConnected,
      frozenAt: r.frozenAt, phase: r.phase, config: r.config, cutsceneStartAt: r.cutsceneStartAt,
      adventureStartedAt: r.adventureStartedAt, emptySince: r.emptySince,
      players: [...r.players.values()].map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, space: p.space,
        // EXPLORING/DIALOGUE flips with every dialogue: that is live data, not stored state.
        activity: p.activity === 'DIALOGUE' ? 'EXPLORING' : p.activity,
        district: '', completed: [...p.completed], connected: p.connected, joinedAt: p.joinedAt,
        examStartedAt: p.examStartedAt, examEndsAt: p.examEndsAt, forced: p.forced, result: p.result,
      })),
    };
  }

  /** Loads a room (replacing any room with the same code) and overlays the latest live poses. */
  importRoom(doc: RoomDoc, live: Record<string, LiveEntry> = {}): void {
    const players = new Map<string, Player>();
    for (const d of doc.players) {
      const l = live[d.id];
      const fresh = !!l && l.space === d.space;
      const liveActivity = fresh && d.space === 'BAGHDAD' && d.activity === 'EXPLORING'
        && (l!.activity === 'EXPLORING' || l!.activity === 'DIALOGUE');
      players.set(d.id, {
        id: d.id, name: d.name, avatar: d.avatar, space: d.space,
        activity: liveActivity ? l!.activity : d.activity,
        district: fresh ? l!.district : d.district,
        pose: fresh
          ? { x: l!.x, y: l!.y, z: l!.z, yaw: l!.yaw, interiorId: l!.interiorId }
          : { ...ZERO_POSE },
        completed: new Set(d.completed), connected: d.connected, lastTelemetryAt: l?.at ?? 0, joinedAt: d.joinedAt,
        examStartedAt: d.examStartedAt, examEndsAt: d.examEndsAt, forced: d.forced, result: d.result,
      });
    }
    const { players: _drop, ...rest } = doc;
    this.rooms.set(doc.code, { ...rest, players });
    this.connRoom.set(doc.teacherId, { code: doc.code, role: 'TEACHER' });
    for (const id of players.keys()) this.connRoom.set(id, { code: doc.code, role: 'STUDENT' });
  }

  has(conn: string): boolean { return this.connRoom.has(conn); }
  roleOf(conn: string): 'STUDENT' | 'TEACHER' | null { return this.connRoom.get(conn)?.role ?? null; }

  /** Everybody in a room with the data a host needs to judge presence. */
  membersOf(code: string): Array<{ id: string; role: 'STUDENT' | 'TEACHER'; connected: boolean; since: number }> {
    const r = this.rooms.get(code);
    if (!r) return [];
    return [
      { id: r.teacherId, role: 'TEACHER', connected: r.teacherConnected, since: r.adventureStartedAt ?? r.cutsceneStartAt ?? 0 },
      ...[...r.players.values()].map((p) => ({ id: p.id, role: 'STUDENT' as const, connected: p.connected, since: p.joinedAt })),
    ];
  }

  /** A known member is talking to us again (after a network drop, locked phone, page reload...). */
  resume(conn: string): boolean {
    const ref = this.connRoom.get(conn);
    const room = ref && this.rooms.get(ref.code);
    if (!ref || !room) return false;
    let changed = false;
    if (ref.role === 'TEACHER') {
      if (!room.teacherConnected) { room.teacherConnected = true; changed = true; }
    } else {
      const p = room.players.get(conn);
      if (!p) return false;
      if (!p.connected) {
        p.connected = true; changed = true;
        // Missed the shared cutscene while away: give them their own.
        if ((room.phase === 'CUTSCENE' || room.phase === 'ADVENTURE') && p.space === 'CUTSCENE') {
          this.sink.send(conn, 'session:cutscene', { startAt: this.now() + this.lead, serverNow: this.now() });
        }
      }
    }
    if (changed) { room.emptySince = null; this.pushState(room); }
    return changed;
  }

  /** No sign of life for a while: mark as disconnected but keep the seat (unlike a voluntary leave). */
  markStale(conn: string): void {
    const ref = this.connRoom.get(conn);
    const room = ref && this.rooms.get(ref.code);
    if (!ref || !room) return;
    if (ref.role === 'TEACHER') room.teacherConnected = false;
    else { const p = room.players.get(conn); if (!p || !p.connected) return; p.connected = false; }
    this.markEmpty(room);
    this.pushState(room);
  }

  /** Poses THIS recipient may see right now (same rules as the socket `room:poses` push). */
  posesFor(conn: string): PlayerPublic[] {
    const ref = this.connRoom.get(conn);
    const room = ref && this.rooms.get(ref.code);
    if (!ref || !room) return [];
    const all = [...room.players.values()].map((p) => this.toPublic(p));
    if (ref.role === 'TEACHER') return visiblePeersForTeacher(all);
    const viewer = all.find((p) => p.id === conn);
    return viewer ? visiblePeersForStudent(viewer, all) : [];
  }

  /** Full snapshot for the teacher, pose-redacted for students. */
  snapshotFor(conn: string): RoomSnapshot | null {
    const ref = this.connRoom.get(conn);
    const room = ref && this.rooms.get(ref.code);
    if (!ref || !room) return null;
    return ref.role === 'TEACHER' ? this.snapshot(room) : this.redacted(room);
  }

  // -------------------------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------------------------
  private newCode(): string | null {
    for (let i = 0; i < 50; i++) {
      const n = Math.floor(this.random() * 10 ** ROOM_CODE_LENGTH);
      const code = String(n).padStart(ROOM_CODE_LENGTH, '0');
      if (!this.rooms.has(code)) return code;
    }
    return null;
  }

  private mergeConfig(base: ClassConfig, cfg?: Partial<ClassConfig>): ClassConfig {
    const out = { ...base };
    if (!cfg) return out;
    if (Array.isArray(cfg.requiredQuestIds)) {
      const ids = [...new Set(cfg.requiredQuestIds.filter((id) => ALL_QUEST_IDS.has(id)))];
      if (ids.length > 0) out.requiredQuestIds = ids;
    }
    if (finite(cfg.examSeconds)) out.examSeconds = Math.round(Math.min(3600, Math.max(60, cfg.examSeconds)));
    if (Array.isArray(cfg.hotsQuestionIds)) {
      const ids = [...new Set(cfg.hotsQuestionIds)].filter((id) => HOTS_QUESTION_IDS.includes(id));
      if (ids.length > 0) out.hotsQuestionIds = ids;
    }
    return out;
  }

  private teacherRoom(conn: string): Room | null {
    const ref = this.connRoom.get(conn);
    if (!ref || ref.role !== 'TEACHER') return null;
    return this.rooms.get(ref.code) ?? null;
  }

  private studentOf(conn: string): { room: Room; p: Player } | null {
    const ref = this.connRoom.get(conn);
    if (!ref || ref.role !== 'STUDENT') return null;
    const room = this.rooms.get(ref.code);
    const p = room?.players.get(conn);
    return room && p ? { room, p } : null;
  }

  private roomConns(room: Room): string[] {
    const ids = [...room.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (room.teacherConnected) ids.push(room.teacherId);
    return ids;
  }

  private markEmpty(room: Room): void {
    room.emptySince = this.roomConns(room).length === 0 ? this.now() : null;
  }

  private toPublic(p: Player): PlayerPublic {
    return {
      id: p.id, name: p.name, avatar: p.avatar, space: p.space, activity: p.activity, district: p.district,
      pose: p.pose, questsDone: p.completed.size, examEndsAt: p.examEndsAt, total: p.result?.total ?? null, connected: p.connected,
    };
  }

  private leaderboard(room: Room): LeaderboardEntry[] {
    const entries = [...room.players.values()]
      .filter((p) => p.result)
      .map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, quest: p.result!.quest, hots: p.result!.hots,
        speed: p.result!.speed, total: p.result!.total, submittedAtMs: p.result!.submittedAtMs,
      }));
    return rankEntries(entries);
  }

  private snapshot(room: Room): RoomSnapshot {
    return {
      code: room.code, phase: room.phase, config: room.config,
      cutsceneStartAt: room.cutsceneStartAt, adventureStartedAt: room.adventureStartedAt,
      teacherConnected: room.teacherConnected, frozenAt: room.frozenAt,
      players: [...room.players.values()].map((p) => this.toPublic(p)),
      leaderboard: this.leaderboard(room),
    };
  }

  private redacted(room: Room): RoomSnapshot {
    const full = this.snapshot(room);
    return { ...full, players: full.players.map((p) => ({ ...p, pose: { ...ZERO_POSE } })) };
  }

  /** Teacher gets the full snapshot; students get it without peers' poses (those only flow through filtered `room:poses`). */
  private pushState(room: Room): void {
    const full = this.snapshot(room);
    const redacted = this.redacted(room);
    if (room.teacherConnected) this.sink.send(room.teacherId, 'room:state', full);
    for (const p of room.players.values()) if (p.connected) this.sink.send(p.id, 'room:state', redacted);
  }
}

/**
 * Validates one telemetry sample exactly like `ClassroomCore.telemetry` does, for hosts that keep poses outside
 * the room (HTTP polling). Returns null for anything non-finite or out of range.
 */
export function sanitizeTelemetry(t: unknown): Telemetry | null {
  const o = t as Partial<Telemetry> | null | undefined;
  if (!o || typeof o !== 'object') return null;
  if (![o.x, o.y, o.z, o.yaw].every(finite)) return null;
  const { x, y, z, yaw } = o as { x: number; y: number; z: number; yaw: number };
  if (Math.abs(x) > COORD_LIMIT || Math.abs(y) > COORD_LIMIT || Math.abs(z) > COORD_LIMIT) return null;
  return {
    x, y, z, yaw,
    interiorId: typeof o.interiorId === 'string' ? o.interiorId.slice(0, 40) : null,
    district: typeof o.district === 'string' ? o.district.slice(0, 40) : '',
    activity: o.activity === 'DIALOGUE' ? 'DIALOGUE' : 'EXPLORING',
  };
}
