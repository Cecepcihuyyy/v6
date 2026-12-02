/**
 * GameEngine: composes the core modules and runs one frame of the game.
 *
 *   SceneManager        renderer / lights / day-night / loop
 *   WorldManager        Baghdad, interiors, relics, NPCs, interaction
 *   PlayerController    local student: input, movement, third-person camera
 *   CutsceneDirector    opening cinematic
 *   RemotePlayersManager other students in the 3D world
 *   DroneCameraController teacher camera (free-fly / follow / bird's-eye)
 *
 * React only mounts the canvas (ThreeGameCanvas.tsx); everything else lives here.
 */
import { DialogueManager } from '../../dialogue/DialogueManager';
import { EventManager } from '../../systems/EventManager';
import type { CutsceneUiState } from '../CutsceneOverlay';
import type { LeaderboardEntry, SpaceId } from '../../multiplayer/protocol';
import { WORLD_BOUNDS_3D } from '../worldLayout3d';
import { CutsceneDirector } from './CutsceneDirector';
import { DroneCameraController } from './DroneCameraController';
import { LeaderboardBoard } from './LeaderboardBoard';
import { PortalFx } from './PortalFx';
import { PlayerController } from './PlayerController';
import { RemotePlayersManager } from './RemotePlayersManager';
import { SceneManager } from './SceneManager';
import type { FrameInfo, GameRole, LiveRef, LocalPlayerNetState } from './types';
import { WorldManager } from './WorldManager';

/** Public handle React / the networking layer can use to talk to the running engine. */
export interface GameEngineApi {
  readonly remotePlayers: RemotePlayersManager;
  readonly drone: DroneCameraController;
  setRole(role: GameRole): void;
  getRole(): GameRole;
  /** Pose of the local student, for broadcasting to the room. */
  getLocalPlayerState(): LocalPlayerNetState;
  /** Draw calls / triangles of the last rendered frame (performance HUD, drone-view checks). */
  getRenderStats(): ReturnType<SceneManager['getRenderStats']>;
  /** Class mode: move the local student (or the teacher's view) to a space. */
  enterSpace(space: SpaceId): void;
  getSpace(): SpaceId | null;
  /** Student: play the portal effect, swap to the exam hall mid-way. `onDone` fires when the effect ends. */
  playExamPortal(onDone?: () => void): void;
  setLeaderboard(entries: LeaderboardEntry[]): void;
  /** Door position of a building in the outdoor world (null if it has none). */
  getBuildingDoor(buildingId: string): { x: number; z: number } | null;
}

/** Interiors reused as the class lobby (classroom) and the exam hall. */
export const LOBBY_ROOM_ID = 'madrasah_main';
export const EXAM_ROOM_ID = 'baitul_hikmah_hall';

export interface GameEngineOptions {
  container: HTMLElement;
  live: LiveRef;
  role: GameRole;
  onCutsceneUi: (ui: CutsceneUiState) => void;
}

/** Far enough that no citizen reacts to the teacher drone. */
const NO_FOCUS = 1e6;

export class GameEngine implements GameEngineApi {
  readonly sm: SceneManager;
  readonly world: WorldManager;
  readonly player: PlayerController;
  readonly cutscene: CutsceneDirector;
  readonly remotePlayers: RemotePlayersManager;
  readonly drone: DroneCameraController;

  private role: GameRole;
  private space: SpaceId | null = null;
  private readonly portal = new PortalFx();
  private board: LeaderboardBoard | null = null;
  private latestBoard: LeaderboardEntry[] = [];
  private readonly unsubs: Array<() => void> = [];

  constructor(private readonly opts: GameEngineOptions) {
    const { container, live } = opts;
    this.role = opts.role;

    this.sm = new SceneManager(container, { startInCutscene: live.current.cutsceneActive });
    this.world = new WorldManager(this.sm, live);

    this.player = new PlayerController(this.sm, this.world, live, {
      onInteract: () => this.world.interact(),
      // `cutscene` is assigned right below; these callbacks only run on later input events.
      onCutsceneKey: (e) => this.cutscene.handleKey(e),
    });
    this.world.attachPlayer(this.player);
    this.cutscene = new CutsceneDirector(this.sm, this.world, this.player, live, opts.onCutsceneUi);

    this.remotePlayers = new RemotePlayersManager(this.world.group, {
      resolveParent: (interiorId) => this.world.getSpaceGroup(interiorId),
    });

    this.drone = new DroneCameraController(
      this.sm,
      {
        ids: () => this.remotePlayers.list().map((p) => p.id),
        position: (id, out) => this.remotePlayers.getWorldPosition(id, out) !== null,
      },
      WORLD_BOUNDS_3D
    );

    this.unsubs.push(
      EventManager.on('world:interact', () => this.world.interact()),
      EventManager.on('world:teleportDistrict', ({ district }) =>
        this.world.teleportToDistrict(district)
      ),
      EventManager.on('cutscene:skip', () => this.cutscene.finish())
    );

    this.applyRole();
    this.sm.setFrameHandler(this.frame);
    this.sm.start();
  }

  // ---------------------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------------------

  setRole(role: GameRole): void {
    if (role === this.role) return;
    this.role = role;
    this.applyRole();
  }

  getRole(): GameRole {
    return this.role;
  }

  /** Cutscene skip / next, used by the React overlay buttons. */
  skipCutscene(): void {
    this.cutscene.finish();
  }

  nextCutsceneBeat(): void {
    this.cutscene.next();
  }

  getLocalPlayerState(): LocalPlayerNetState {
    return this.player.getNetState();
  }

  getRenderStats(): ReturnType<SceneManager['getRenderStats']> {
    return this.sm.getRenderStats();
  }

  getSpace(): SpaceId | null {
    return this.space;
  }

  /**
   * Class mode. Student: LOBBY/EXAM are locked interiors, CUTSCENE/BAGHDAD are the outdoor world
   * (remote avatars are only rendered in the social spaces LOBBY and EXAM).
   * Teacher: switches which space the drone is looking at.
   */
  enterSpace(space: SpaceId): void {
    this.space = space;
    const teacher = this.role === 'teacher';
    const roomId = space === 'LOBBY' ? LOBBY_ROOM_ID : space === 'EXAM' ? EXAM_ROOM_ID : null;

    if (teacher) {
      const dims = this.world.viewSpaceAsTeacher(roomId);
      this.remotePlayers.setViewerSpace(roomId);
      if (roomId && dims) {
        this.ensureBoard();
        this.drone.jumpTo(0, Math.min(dims.roomHeight - 0.9, 4.4), dims.roomDepth * 0.42, 0, 1.0, -dims.roomDepth * 0.1);
      } else {
        this.drone.flyTo(0, 0, 46);
      }
      return;
    }

    this.remotePlayers.setEnabled(space === 'LOBBY' || space === 'EXAM');
    if (roomId) {
      this.world.enterLockedRoom(roomId);
      if (space === 'EXAM') this.ensureBoard();
    } else {
      this.world.leaveLockedRoom();
    }
  }

  playExamPortal(onDone?: () => void): void {
    if (this.role === 'teacher' || this.portal.playing) {
      onDone?.();
      return;
    }
    const interior = this.world.activeInterior;
    const parent = this.world.getSpaceGroup(interior?.def.buildingId ?? null);
    this.portal.play(
      parent,
      this.player.position.x,
      this.player.position.z,
      () => this.enterSpace('EXAM'),
      onDone
    );
  }

  getBuildingDoor(buildingId: string): { x: number; z: number } | null {
    return this.world.getBuildingDoor(buildingId);
  }

  setLeaderboard(entries: LeaderboardEntry[]): void {
    this.latestBoard = entries;
    this.board?.setEntries(entries);
  }

  /** Hangs the live board on the back wall of the exam hall (built lazily with the room). */
  private ensureBoard(): void {
    if (this.board) return;
    const hall = this.world.getSpaceGroup(EXAM_ROOM_ID);
    if (hall === this.world.group) return; // room not built yet
    this.board = new LeaderboardBoard(3.4);
    this.board.mesh.position.set(0, 2.7, -5.88);
    hall.add(this.board.mesh);
    this.board.setEntries(this.latestBoard);
  }

  private applyRole(): void {
    const teacher = this.role === 'teacher';
    this.player.setEnabled(!teacher);
    this.drone.setActive(teacher);
    this.remotePlayers.setBeaconsVisible(teacher);
    if (teacher) {
      this.world.clearNearbyTarget();
      // Spectate from outside: leave any building the local avatar was standing in.
      if (this.world.activeInterior) this.world.exitBuilding();
    } else {
      this.sm.camera.fov = 48;
      this.sm.camera.updateProjectionMatrix();
    }
  }

  // ---------------------------------------------------------------------------------------
  // Frame
  // ---------------------------------------------------------------------------------------

  private readonly frame = (f: FrameInfo): void => {
    const live = this.opts.live.current;
    const teacher = this.role === 'teacher';

    this.portal.update(f.rawDt);

    // Rebuild avatars if the player picked another character.
    this.player.syncGender();
    this.cutscene.syncGender();

    if (!teacher && live.cutsceneActive) {
      // (If the cutscene already finished but React has not flipped the prop yet, update() is a
      // no-op and the gameplay pose is simply held.)
      this.cutscene.update(f);
      this.remotePlayers.update(f.dt, f.idleClock, this.sm.camera, f.nowMs);
      return;
    }
    this.cutscene.rearm();

    // Ensure the exploration group is the visible one.
    if (this.world.ensureOutdoorVisible()) this.cutscene.hideClassroom();

    if (teacher) this.updateTeacher(f);
    else this.updateStudent(f);

    this.remotePlayers.update(f.dt, f.idleClock, this.sm.camera, f.nowMs);
  };

  private updateStudent(f: FrameInfo): void {
    const { dt, nowMs, idleClock } = f;
    const player = this.player;

    player.updateCameraInput(dt);

    // Day / night cycle (outdoors only; paused while a dialogue/menu freezes input)
    if (!this.world.activeInterior) {
      if (!player.isInputFrozen) this.sm.advanceTimeOfDay(dt);
      this.sm.applySky();
      this.sm.emitTimeOfDay();
    }

    const dialogueActive = DialogueManager.getSnapshot().isActive;
    this.world.update(
      dt,
      nowMs,
      idleClock,
      player.position.x,
      player.position.z,
      dialogueActive || player.isInputFrozen
    );

    player.updateMovement(dt, idleClock);
    player.emitTileChange();
    this.world.updateNearbyTarget();
    player.updateCamera(dt);

    this.remotePlayers.setViewerSpace(this.world.activeInterior?.def.buildingId ?? null);
  }

  private updateTeacher(f: FrameInfo): void {
    const { dt, nowMs, idleClock } = f;

    // The teacher watches the city continuously: the clock never pauses.
    this.sm.advanceTimeOfDay(dt);
    this.sm.applySky();
    this.sm.emitTimeOfDay();

    this.world.update(dt, nowMs, idleClock, NO_FOCUS, NO_FOCUS, false);
    this.remotePlayers.setViewerSpace(this.world.activeInterior?.def.buildingId ?? null);
    this.drone.update(dt);
  }

  dispose(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs.length = 0;
    this.drone.dispose();
    this.portal.dispose();
    this.board?.dispose();
    this.remotePlayers.dispose();
    this.player.dispose();
    this.cutscene.dispose();
    this.world.dispose();
    this.sm.dispose();
  }
}
