import type * as THREE from 'three';
import type { PlayerAvatarGender } from '../../types/game';
import type { BuildingInteriorDef } from '../interiors3d';
import type { ArticulatedCharacterRig } from '../models3d';
import type { AmbientNpcSpec3D } from '../ambientNpcs3d';
import type { AabbCollider3D } from '../worldLayout3d';
import type { RoomBounds } from './math';

/** Which role the local client plays. Students walk the world; the teacher flies a drone. */
export type GameRole = 'student' | 'teacher';

/** Latest React props, read by the engine every frame through a ref (no re-mounting). */
export interface LiveProps {
  cutsceneActive: boolean;
  playerGender: PlayerAvatarGender;
  playerName: string;
  collected: Set<string>;
  initialTile: { x: number; y: number };
  onCutsceneFinished: () => void;
}

export interface LiveRef {
  readonly current: LiveProps;
}

/** Per-frame timing passed down by SceneManager. */
export interface FrameInfo {
  /** Clamped delta time (s) used for simulation. */
  dt: number;
  /** Unclamped delta time (s) used for cinematics. */
  rawDt: number;
  nowMs: number;
  /** Seconds, for idle sway animations. */
  idleClock: number;
}

export interface AmbientNpcRecord {
  spec: AmbientNpcSpec3D;
  rig: ArticulatedCharacterRig;
  x: number;
  z: number;
  yaw: number;
  waypointIdx: number;
  pauseRemaining: number;
  walkPhase: number;
}

export interface CachedInteriorRoom {
  def: BuildingInteriorDef;
  group: THREE.Group;
  exitRing: THREE.Mesh;
  bounds: RoomBounds;
  colliders: AabbCollider3D[];
  npcs: AmbientNpcRecord[];
}

/** What PlayerController needs to know about the world it walks in. */
export interface PlayerWorldView {
  readonly group: THREE.Group;
  readonly colliders: AabbCollider3D[];
  readonly occluders: THREE.Object3D[];
  readonly activeInterior: CachedInteriorRoom | null;
}

/** Compact pose of the local player, for network sync (Phase 2). */
export interface LocalPlayerNetState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Current speed in m/s (lets remote clients pick walk vs idle animation). */
  speed: number;
  interiorId: string | null;
}
