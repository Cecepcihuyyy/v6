/**
 * Shared multiplayer protocol (client + server). Pure types / constants, no runtime deps.
 * Transport: Socket.io. One Socket.io room per class, identified by a 6-digit Room Code.
 */
import type { PlayerAvatarGender } from '../types/game';
import type { ResultRow } from '../shared/resultsCsv';

export type ClassRole = 'STUDENT' | 'TEACHER';

/** Avatar model names from the brief, mapped to the game's gender flag. */
export type AvatarId = 'Student_Male' | 'Student_Female_Hijab';
export const avatarToGender = (a: AvatarId): PlayerAvatarGender =>
  a === 'Student_Female_Hijab' ? 'girl' : 'boy';
export const genderToAvatar = (g: PlayerAvatarGender): AvatarId =>
  g === 'girl' ? 'Student_Female_Hijab' : 'Student_Male';

/** Session flow (4 stages): LOBBY -> CUTSCENE -> ADVENTURE (quests, then exam) -> ENDED. */
export type SessionPhase = 'LOBBY' | 'CUTSCENE' | 'ADVENTURE' | 'ENDED';

/** Where a student physically is. Coordinates of different spaces overlap, so they are never mixed. */
export type SpaceId = 'LOBBY' | 'CUTSCENE' | 'BAGHDAD' | 'EXAM';

/** What the student is doing (telemetry). */
export type Activity =
  | 'LOBBY'
  | 'EXPLORING'
  | 'DIALOGUE'
  | 'QUEST_DONE'
  | 'EXAM'
  | 'FINISHED';

export const ROOM_CODE_LENGTH = 6;
export const TELEMETRY_INTERVAL_MS = 100;
export const CUTSCENE_LEAD_MS = 1500;
export const DEFAULT_EXAM_SECONDS = 15 * 60;
export const MAX_STUDENTS = 40;

export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Building the student is inside (outdoor world only), or null. */
  interiorId: string | null;
}

export interface Telemetry extends Pose {
  district: string;
  activity: Activity;
}

export interface QuestScore {
  /** ids of designated quests completed so far */
  completed: string[];
  /** 0..100 */
  score: number;
}

export interface ScoreBreakdown {
  quest: number; // 0..100
  hots: number; // 0..100
  speed: number; // 0..100
  total: number; // 0..100 weighted
}

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: AvatarId;
  space: SpaceId;
  activity: Activity;
  district: string;
  pose: Pose;
  questsDone: number;
  /** Server timestamp the exam ends (shifted by teacher pauses); null outside the exam. */
  examEndsAt: number | null;
  /** present once the exam is submitted */
  total: number | null;
  connected: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: AvatarId;
  quest: number;
  hots: number;
  speed: number;
  total: number;
  rank: number;
  submittedAtMs: number;
}

export interface ClassConfig {
  /** Quest ids every student must finish before the exam portal opens. */
  requiredQuestIds: string[];
  examSeconds: number;
  /** ids of HOTS questions used (chosen by the server, same for everyone). */
  hotsQuestionIds: string[];
}

export interface RoomSnapshot {
  code: string;
  phase: SessionPhase;
  config: ClassConfig;
  /** Server time (ms) the cutscene starts on every client; null before "Mulai Petualangan". */
  cutsceneStartAt: number | null;
  adventureStartedAt: number | null;
  teacherConnected: boolean;
  /** Server time the teacher paused the class; null when running. */
  frozenAt: number | null;
  players: PlayerPublic[];
  leaderboard: LeaderboardEntry[];
}

// ---------------------------------------------------------------------------------------------
// Client -> server events
// ---------------------------------------------------------------------------------------------
export interface ClientToServerEvents {
  'room:create': (
    p: { teacherName: string; config?: Partial<ClassConfig> },
    ack: (r: Ack<{ code: string; playerId: string }>) => void
  ) => void;
  'room:join': (
    p: { code: string; name: string; avatar: AvatarId },
    ack: (r: Ack<{ playerId: string; snapshot: RoomSnapshot }>) => void
  ) => void;
  'room:leave': () => void;
  'teacher:configure': (p: Partial<ClassConfig>, ack?: (r: Ack<null>) => void) => void;
  'teacher:start': (ack?: (r: Ack<{ startAt: number }>) => void) => void;
  'teacher:end': (ack?: (r: Ack<null>) => void) => void;
  'teacher:freeze': (p: { frozen: boolean }, ack?: (r: Ack<null>) => void) => void;
  /** Force students into the exam hall (one student, or all who are not there yet). */
  'teacher:forceExam': (p: { studentId?: string }, ack?: (r: Ack<{ count: number }>) => void) => void;
  'teacher:results': (ack: (r: Ack<ResultRow[]>) => void) => void;
  'student:telemetry': (t: Telemetry) => void;
  'student:questComplete': (p: { questId: string }) => void;
  'student:cutsceneDone': () => void;
  'student:enterExam': (ack?: (r: Ack<{ startedAt: number; endsAt: number }>) => void) => void;
  'student:submitExam': (
    p: { answers: Array<number | null>; tabSwitches: number },
    ack?: (r: Ack<{ breakdown: ScoreBreakdown; rank: number }>) => void
  ) => void;
  'clock:ping': (clientSentAt: number, ack: (serverNow: number) => void) => void;
}

// ---------------------------------------------------------------------------------------------
// Server -> client events
// ---------------------------------------------------------------------------------------------
export interface ServerToClientEvents {
  /** Full state, sent on join and on every structural change. */
  'room:state': (s: RoomSnapshot) => void;
  /** Visibility-filtered poses (already filtered for THIS recipient), ~10 Hz. */
  'room:poses': (p: { t: number; players: PlayerPublic[] }) => void;
  'session:cutscene': (p: { startAt: number; serverNow: number }) => void;
  'session:ended': () => void;
  /** The teacher forces this student into the exam hall. */
  'exam:force': () => void;
  'leaderboard:update': (lb: LeaderboardEntry[]) => void;
  'room:closed': (reason: string) => void;
}

export type Ack<T> = { ok: true; data: T } | { ok: false; error: string };
export const ok = <T>(data: T): Ack<T> => ({ ok: true, data });
export const fail = (error: string): Ack<never> => ({ ok: false, error });

/** Server-side limits / validation shared by client UI. */
export const NAME_MAX = 20;
export const isValidRoomCode = (c: string): boolean => /^\d{6}$/.test(c);
export const sanitizeName = (n: string): string =>
  n.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, NAME_MAX);
