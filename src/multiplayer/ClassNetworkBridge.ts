/**
 * ClassNetworkBridge: glues ClassClient to the running 3D engine.
 *  - STUDENT: 100 ms telemetry (x,y,z, district, activity), synced cutscene start, remote avatars only
 *    in LOBBY / EXAM, automatic exam portal once the server reports QUEST_DONE, live leaderboard.
 *  - TEACHER: receives every pose and shows those of the space being viewed.
 */
import type { GameEngineApi } from '../game3d/core/GameEngine';
import type { ClassClient } from './ClassClient';
import { placeAtDoorWhenIndoors, selectRenderable, toRemoteState } from './remoteMapping';
import {
  TELEMETRY_INTERVAL_MS,
  type Activity, type ClassRole, type RoomSnapshot, type SpaceId,
} from './protocol';

export interface BridgeCallbacks {
  /** Server-synchronised moment to start the opening cutscene (fires once, at the shared instant). */
  onCutsceneStart(): void;
  /** Portal effect has swapped the student into the exam hall; the exam UI may open. */
  onExamEntered(info: { startedAt: number; endsAt: number }): void;
  /** Portal effect is about to play (drive the screen flash). */
  onPortalStart?(): void;
  onError(message: string): void;
  /** True while a dialogue / modal is open; the exam portal waits until it is false. */
  isBusy(): boolean;
}

export interface BridgeDeps {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (h: unknown) => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (h: unknown) => void;
  now: () => number;
}

const realDeps: BridgeDeps = {
  setTimeout: (f, m) => setTimeout(f, m), clearTimeout: (h) => clearTimeout(h as never),
  setInterval: (f, m) => setInterval(f, m), clearInterval: (h) => clearInterval(h as never),
  now: () => Date.now(),
};

export class ClassNetworkBridge {
  private engine: GameEngineApi | null = null;
  private timers: unknown[] = [];
  private offs: Array<() => void> = [];
  private activity: Activity = 'LOBBY';
  private district = '';
  private space: SpaceId = 'LOBBY';
  private viewSpace: SpaceId | null = null; // teacher
  private portalStarted = false;
  private pendingForce = false;
  private cutsceneScheduled = false;
  private lastState: RoomSnapshot | null = null;
  private disposed = false;

  constructor(
    private readonly client: ClassClient,
    private readonly role: ClassRole,
    private readonly cb: BridgeCallbacks,
    private readonly deps: BridgeDeps = realDeps
  ) {
    this.offs.push(
      client.on('state', (s) => this.onState(s)),
      client.on('poses', (p) => this.onPoses(p)),
      client.on('cutscene', (c) => this.onCutscene(c.startAtLocal)),
      client.on('leaderboard', (lb) => this.engine?.setLeaderboard(lb)),
      client.on('forceExam', () => this.onForceExam()),
    );
    if (role === 'STUDENT') {
      this.timers.push(deps.setInterval(() => this.sendTelemetry(), TELEMETRY_INTERVAL_MS));
    }
  }

  getSpace(): SpaceId { return this.space; }

  attachEngine(engine: GameEngineApi | null): void {
    this.engine = engine;
    if (!engine) return;
    if (this.role === 'STUDENT') {
      engine.enterSpace(this.space);
    } else {
      this.viewSpace = this.viewSpace ?? 'LOBBY';
      engine.enterSpace(this.viewSpace);
    }
    if (this.lastState) engine.setLeaderboard(this.lastState.leaderboard);
  }

  // --- local game feedback (student) -----------------------------------------------------------
  setActivity(a: 'EXPLORING' | 'DIALOGUE'): void { if (this.activity === 'EXPLORING' || this.activity === 'DIALOGUE') this.activity = a; }
  setDistrict(d: string): void { this.district = d; }
  questCompleted(questId: string): void { this.client.questComplete(questId); }
  /** Opening cutscene finished (or skipped) on this client. */
  cutsceneFinished(): void {
    if (this.space !== 'CUTSCENE') return;
    this.space = 'BAGHDAD';
    this.activity = 'EXPLORING';
    this.engine?.enterSpace('BAGHDAD');
    this.client.cutsceneDone();
    if (this.pendingForce) this.onForceExam();
  }

  // --- teacher ---------------------------------------------------------------------------------
  setTeacherViewSpace(space: SpaceId): void {
    this.viewSpace = space;
    this.engine?.remotePlayers.clear();
    this.engine?.enterSpace(space);
  }

  // --- internals -------------------------------------------------------------------------------
  private sendTelemetry(): void {
    if (this.disposed || !this.engine || !this.client.isConnected) return;
    if (this.space === 'CUTSCENE') return;
    const s = this.engine.getLocalPlayerState();
    this.client.sendTelemetry({
      x: s.x, y: s.y, z: s.z, yaw: s.yaw, interiorId: s.interiorId,
      district: this.district, activity: this.activity === 'DIALOGUE' ? 'DIALOGUE' : 'EXPLORING',
    });
  }

  private onCutscene(startAtLocal: number): void {
    if (this.cutsceneScheduled || this.role !== 'STUDENT') return;
    this.cutsceneScheduled = true;
    this.space = 'CUTSCENE';
    this.activity = 'LOBBY';
    this.engine?.enterSpace('CUTSCENE');
    const wait = Math.max(0, startAtLocal - this.deps.now());
    this.timers.push(this.deps.setTimeout(() => { if (!this.disposed) this.cb.onCutsceneStart(); }, wait));
  }

  private onState(s: RoomSnapshot): void {
    this.lastState = s;
    this.engine?.setLeaderboard(s.leaderboard);
    if (this.role !== 'STUDENT' || !this.client.playerId) return;
    const me = s.players.find((p) => p.id === this.client.playerId);
    if (me?.activity === 'QUEST_DONE' && this.space === 'BAGHDAD' && !this.portalStarted) {
      this.portalStarted = true;
      this.waitThenPortal();
    }
  }

  /** Teacher forced this student into the exam: same portal, no quest requirement. */
  private onForceExam(): void {
    if (this.role !== 'STUDENT' || this.portalStarted) return;
    if (this.space === 'CUTSCENE') { this.pendingForce = true; return; } // after the cutscene ends
    if (this.space !== 'BAGHDAD') return;
    this.pendingForce = false;
    this.portalStarted = true;
    this.waitThenPortal();
  }

  /** Never yank a student out of a dialogue: wait until the UI is free, then open the portal. */
  private waitThenPortal(): void {
    if (this.disposed) return;
    if (this.cb.isBusy()) {
      this.timers.push(this.deps.setTimeout(() => this.waitThenPortal(), 500));
      return;
    }
    this.client.enterExam().then(
      (info) => {
        if (this.disposed) return;
        const finish = () => {
          this.space = 'EXAM';
          this.activity = 'EXAM';
          this.cb.onExamEntered(info);
        };
        this.cb.onPortalStart?.();
        if (this.engine) this.engine.playExamPortal(finish);
        else finish();
      },
      (e: Error) => { this.portalStarted = false; this.cb.onError(e.message); }
    );
  }

  private onPoses(p: { t: number; players: import('./protocol').PlayerPublic[] }): void {
    const engine = this.engine;
    if (!engine) return;
    if (this.role === 'STUDENT') {
      if (this.space !== 'LOBBY' && this.space !== 'EXAM') return;
      // After the portal the engine switches space; poses of the old space were already filtered server-side.
      engine.remotePlayers.applySnapshot(p.players.map((x) => toRemoteState(x)));
      return;
    }
    const doorOf = (id: string) => engine.getBuildingDoor(id);
    const list = selectRenderable(p.players, this.viewSpace).map((x) =>
      this.viewSpace === 'BAGHDAD' ? placeAtDoorWhenIndoors(x, doorOf) : x
    );
    engine.remotePlayers.applySnapshot(list.map((x) => toRemoteState(x)));
  }

  dispose(): void {
    this.disposed = true;
    this.offs.forEach((o) => o());
    this.timers.forEach((t) => { this.deps.clearTimeout(t); this.deps.clearInterval(t); });
    this.timers = [];
  }
}
