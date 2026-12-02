/**
 * RemotePlayersManager: renders the *other* people of the class inside the 3D world.
 *
 *  - spawn / despawn avatars when players join or leave
 *  - smooth position + rotation through snapshot interpolation (see snapshotInterpolation.ts)
 *  - name + status labels above each avatar, readable even from the teacher's bird's-eye view
 *  - optional beacons so the teacher can spot students from far above
 *
 * The manager is transport-agnostic: the networking layer (Colyseus / Socket.io, Phase 2) just calls
 * `upsert()` / `applySnapshot()` / `remove()`.
 */
import * as THREE from 'three';
import type { PlayerAvatarGender } from '../../types/game';
import { createStudentCharacter3D, type ArticulatedCharacterRig } from '../models3d';
import { advanceWalkPhase, applyWalkPose, settleToIdle } from './characterAnimation';
import { clampVal } from './math';
import { STATUS_COLORS } from '../../multiplayer/statusColors';
import { SnapshotBuffer } from './snapshotInterpolation';

export type RemotePlayerStatus =
  | 'online'
  | 'idle'
  | 'in_dialogue'
  | 'in_quiz'
  | 'in_exam'
  | 'finished'
  | 'disconnected';

export interface RemotePlayerState {
  id: string;
  name: string;
  gender: PlayerAvatarGender;
  x: number;
  y?: number;
  z: number;
  /** Facing (radians, same convention as the local player's root.rotation.y). */
  yaw: number;
  status?: RemotePlayerStatus;
  /** Building the player is inside, or null/undefined when outdoors. */
  interiorId?: string | null;
  /** Server timestamp (ms). If omitted the local receive time is used. */
  t?: number;
}

export interface RemotePlayerInfo {
  id: string;
  name: string;
  status: RemotePlayerStatus;
  interiorId: string | null;
}

export interface RemotePlayersOptions {
  /** Delay (ms) between receiving and rendering a pose; larger = smoother, more latent. */
  interpolationDelayMs?: number;
  /** Hard cap on avatars (safety for big classes). */
  maxPlayers?: number;
  /** Where an avatar lives: outdoors group or an interior group. Defaults to `fallbackParent`. */
  resolveParent?: (interiorId: string | null) => THREE.Object3D;
}

const STATUS_STYLE: Record<RemotePlayerStatus, { color: string; text: string }> = {
  online: { color: STATUS_COLORS.online, text: '' },
  idle: { color: STATUS_COLORS.idle, text: 'Diam' },
  in_dialogue: { color: STATUS_COLORS.in_dialogue, text: 'Dialog' },
  in_quiz: { color: STATUS_COLORS.in_quiz, text: 'Kuis' },
  in_exam: { color: STATUS_COLORS.in_exam, text: 'Ujian' },
  finished: { color: STATUS_COLORS.finished, text: 'Selesai' },
  disconnected: { color: STATUS_COLORS.disconnected, text: 'Terputus' },
};

const LABEL_W = 256;
const LABEL_H = 64;
const LABEL_BASE_SCALE_X = 2.4;
const LABEL_BASE_SCALE_Y = LABEL_BASE_SCALE_X * (LABEL_H / LABEL_W);
const LABEL_HEIGHT = 2.55;
/** Beyond this distance labels / beacons grow so they stay legible from the drone. */
const LABEL_FULL_SIZE_DIST = 14;
const LABEL_MAX_GROWTH = 7;

interface RemoteEntry {
  id: string;
  name: string;
  gender: PlayerAvatarGender;
  status: RemotePlayerStatus;
  interiorId: string | null;
  rig: ArticulatedCharacterRig;
  root: THREE.Group;
  buffer: SnapshotBuffer;
  label: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTexture: THREE.CanvasTexture;
  beacon: THREE.Mesh;
  walkPhase: number;
  lastX: number;
  lastZ: number;
  smoothedSpeed: number;
  initialised: boolean;
  parent: THREE.Object3D;
}

function drawLabel(entry: RemoteEntry): void {
  const canvas = entry.labelCanvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const style = STATUS_STYLE[entry.status];
  (entry.beacon.material as THREE.MeshBasicMaterial).color.set(style.color);
  ctx.clearRect(0, 0, LABEL_W, LABEL_H);

  // Measure to size the pill around the text.
  ctx.font = '600 26px system-ui, -apple-system, "Segoe UI", sans-serif';
  const name = entry.name.length > 18 ? `${entry.name.slice(0, 17)}…` : entry.name;
  const statusText = style.text;
  const nameW = ctx.measureText(name).width;
  ctx.font = '500 18px system-ui, -apple-system, "Segoe UI", sans-serif';
  const statusW = statusText ? ctx.measureText(statusText).width + 10 : 0;
  const total = Math.min(LABEL_W - 4, 34 + nameW + statusW + 16);
  const x0 = (LABEL_W - total) / 2;

  ctx.fillStyle = 'rgba(17, 24, 39, 0.78)';
  ctx.beginPath();
  const r = 18;
  const y0 = 12;
  const h = 40;
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x0 + total, y0, x0 + total, y0 + h, r);
  ctx.arcTo(x0 + total, y0 + h, x0, y0 + h, r);
  ctx.arcTo(x0, y0 + h, x0, y0, r);
  ctx.arcTo(x0, y0, x0 + total, y0, r);
  ctx.closePath();
  ctx.fill();

  // Status dot
  ctx.fillStyle = style.color;
  ctx.beginPath();
  ctx.arc(x0 + 20, y0 + h / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f9fafb';
  ctx.font = '600 26px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(name, x0 + 34, y0 + h / 2 + 1);

  if (statusText) {
    ctx.fillStyle = style.color;
    ctx.font = '500 18px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(statusText, x0 + 34 + nameW + 10, y0 + h / 2 + 2);
  }
  entry.labelTexture.needsUpdate = true;
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
}

export class RemotePlayersManager {
  private readonly entries = new Map<string, RemoteEntry>();
  private readonly interpolationDelayMs: number;
  private readonly maxPlayers: number;
  private readonly resolveParent: (interiorId: string | null) => THREE.Object3D;
  private viewerInterior: string | null = null;
  private labelsVisible = true;
  private enabled = true;
  private beaconsVisible = false;
  private readonly tmpWorld = new THREE.Vector3();

  constructor(
    fallbackParent: THREE.Object3D,
    opts: RemotePlayersOptions = {}
  ) {
    this.interpolationDelayMs = opts.interpolationDelayMs ?? 110;
    this.maxPlayers = opts.maxPlayers ?? 80;
    this.resolveParent = opts.resolveParent ?? (() => fallbackParent);
  }

  // ---------------------------------------------------------------------------------------
  // Network-facing API
  // ---------------------------------------------------------------------------------------

  /** Add a player, or feed a new snapshot for an existing one. */
  upsert(state: RemotePlayerState, receivedAtMs: number = performance.now()): void {
    if (!this.enabled) return;
    let entry = this.entries.get(state.id);
    if (!entry) {
      if (this.entries.size >= this.maxPlayers) return;
      entry = this.spawn(state);
    } else {
      this.applyMeta(entry, state);
    }
    entry.buffer.push(state.t ?? receivedAtMs, {
      x: state.x,
      y: state.y ?? 0,
      z: state.z,
      yaw: state.yaw,
    });
  }

  /** Full-state snapshot: upserts everyone listed and removes anyone missing. */
  applySnapshot(states: RemotePlayerState[], receivedAtMs: number = performance.now()): void {
    if (!this.enabled) return;
    const seen = new Set<string>();
    for (const s of states) {
      seen.add(s.id);
      this.upsert(s, receivedAtMs);
    }
    for (const id of Array.from(this.entries.keys())) {
      if (!seen.has(id)) this.remove(id);
    }
  }

  remove(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.parent.remove(entry.root);
    disposeObject(entry.root);
    entry.labelTexture.dispose();
    (entry.label.material as THREE.SpriteMaterial).dispose();
    this.entries.delete(id);
  }

  /**
   * Quest phase of a student: other players are neither rendered nor kept (solo-instance visuals while
   * telemetry keeps flowing to the server). Re-enabled in the lobby / exam hall.
   */
  setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) this.clear();
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  clear(): void {
    for (const id of Array.from(this.entries.keys())) this.remove(id);
  }

  // ---------------------------------------------------------------------------------------
  // Queries (teacher UI / drone)
  // ---------------------------------------------------------------------------------------

  get count(): number {
    return this.entries.size;
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  list(): RemotePlayerInfo[] {
    return Array.from(this.entries.values()).map((e) => ({
      id: e.id,
      name: e.name,
      status: e.status,
      interiorId: e.interiorId,
    }));
  }

  /** World-space position of a player (for the drone's lock-on); null if unknown. */
  getWorldPosition(id: string, out: THREE.Vector3 = this.tmpWorld): THREE.Vector3 | null {
    const e = this.entries.get(id);
    if (!e) return null;
    e.root.getWorldPosition(out);
    return out;
  }

  // ---------------------------------------------------------------------------------------
  // View settings
  // ---------------------------------------------------------------------------------------

  /** The space the local viewer is in; players in other spaces are hidden. */
  setViewerSpace(interiorId: string | null): void {
    this.viewerInterior = interiorId;
  }

  setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
  }

  /** Teacher drone: show a bright marker above every student. */
  setBeaconsVisible(visible: boolean): void {
    this.beaconsVisible = visible;
  }

  // ---------------------------------------------------------------------------------------
  // Per-frame
  // ---------------------------------------------------------------------------------------

  update(dt: number, idleClock: number, camera: THREE.Camera, nowMs: number = performance.now()): void {
    const renderT = nowMs - this.interpolationDelayMs;
    const camPos = camera.position;

    for (const e of this.entries.values()) {
      const pose = e.buffer.sample(renderT);
      if (!pose) continue;

      // Interior groups are built lazily; keep the avatar in the right coordinate space.
      const space = this.resolveParent(e.interiorId);
      if (space !== e.parent) {
        space.add(e.root);
        e.parent = space;
      }

      const visible = e.interiorId === this.viewerInterior;
      e.root.visible = visible && e.status !== 'disconnected';
      e.label.visible = visible && this.labelsVisible;
      e.beacon.visible = visible && this.beaconsVisible;
      if (!visible) continue;

      // Position + facing
      e.root.position.set(pose.x, pose.y, pose.z);
      e.root.rotation.y = pose.yaw;

      // Derive speed from the interpolated motion so the gait matches what we see.
      const moved = Math.hypot(pose.x - e.lastX, pose.z - e.lastZ);
      const instantSpeed = e.initialised && dt > 0 ? moved / dt : 0;
      e.lastX = pose.x;
      e.lastZ = pose.z;
      e.initialised = true;
      // Ignore teleports when estimating speed.
      const speed = instantSpeed > 30 ? 0 : instantSpeed;
      e.smoothedSpeed += (speed - e.smoothedSpeed) * (1 - Math.exp(-10 * dt));

      const baseSpeed = 7.8;
      if (e.smoothedSpeed > 0.35) {
        const speedRatio = Math.min(1, e.smoothedSpeed / baseSpeed);
        const gaitRatio = Math.min(1.5, e.smoothedSpeed / baseSpeed);
        e.walkPhase = advanceWalkPhase(e.walkPhase, dt, gaitRatio);
        applyWalkPose(e.rig, e.walkPhase, speedRatio);
      } else {
        settleToIdle(e.rig, dt, idleClock + e.walkPhase);
      }

      // Keep labels / beacons legible at any distance.
      const dist = camPos.distanceTo(e.root.position);
      const grow = clampVal(dist / LABEL_FULL_SIZE_DIST, 1, LABEL_MAX_GROWTH);
      e.label.scale.set(LABEL_BASE_SCALE_X * grow, LABEL_BASE_SCALE_Y * grow, 1);
      e.label.position.y = LABEL_HEIGHT + (grow - 1) * 0.35;
      if (e.beacon.visible) {
        e.beacon.scale.setScalar(grow);
        e.beacon.position.y = LABEL_HEIGHT + 0.1 + (grow - 1) * 0.9;
        e.beacon.rotation.y += dt * 2.2;
      }
    }
  }

  // ---------------------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------------------

  private spawn(state: RemotePlayerState): RemoteEntry {
    const rig = createStudentCharacter3D(state.gender);
    const root = rig.root;
    root.position.set(state.x, state.y ?? 0, state.z);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = LABEL_W;
    labelCanvas.height = LABEL_H;
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    labelTexture.minFilter = THREE.LinearFilter;
    labelTexture.generateMipmaps = false;
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: labelTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
      })
    );
    label.renderOrder = 999;
    label.scale.set(LABEL_BASE_SCALE_X, LABEL_BASE_SCALE_Y, 1);
    label.position.y = LABEL_HEIGHT;
    root.add(label);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, fog: false, depthTest: false })
    );
    beacon.renderOrder = 998;
    beacon.visible = false;
    root.add(beacon);

    const interiorId = state.interiorId ?? null;
    const parent = this.resolveParent(interiorId);
    parent.add(root);

    const entry: RemoteEntry = {
      id: state.id,
      name: state.name,
      gender: state.gender,
      status: state.status ?? 'online',
      interiorId,
      rig,
      root,
      buffer: new SnapshotBuffer(),
      label,
      labelCanvas,
      labelTexture,
      beacon,
      walkPhase: Math.random() * Math.PI * 2,
      lastX: state.x,
      lastZ: state.z,
      smoothedSpeed: 0,
      initialised: false,
      parent,
    };
    drawLabel(entry);
    this.entries.set(state.id, entry);
    return entry;
  }

  private applyMeta(entry: RemoteEntry, state: RemotePlayerState): void {
    let redraw = false;
    if (state.name !== entry.name) {
      entry.name = state.name;
      redraw = true;
    }
    const status = state.status ?? 'online';
    if (status !== entry.status) {
      entry.status = status;
      redraw = true;
    }
    if (redraw) drawLabel(entry);

    if (state.gender !== entry.gender) {
      // Avatar choice changed: rebuild the body, keep label + beacon.
      const old = entry.rig;
      entry.gender = state.gender;
      const next = createStudentCharacter3D(state.gender);
      entry.parent.remove(entry.root);
      next.root.position.copy(entry.root.position);
      next.root.rotation.copy(entry.root.rotation);
      next.root.add(entry.label, entry.beacon);
      entry.parent.add(next.root);
      disposeObject(old.root);
      entry.rig = next;
      entry.root = next.root;
    }

    const interiorId = state.interiorId ?? null;
    if (interiorId !== entry.interiorId) {
      entry.interiorId = interiorId;
      const parent = this.resolveParent(interiorId);
      if (parent !== entry.parent) {
        parent.add(entry.root);
        entry.parent = parent;
      }
      // A space change is a teleport: don't glide through walls.
      entry.buffer.clear();
      entry.initialised = false;
    }
  }

  dispose(): void {
    this.clear();
  }
}
