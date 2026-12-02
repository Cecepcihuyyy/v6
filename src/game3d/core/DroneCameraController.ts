/**
 * DroneCameraController: the Teacher's camera.
 *
 *  - Free-Fly Drone : W/A/S/D move, Space up, Shift down, Ctrl boost, drag to look, wheel = speed
 *  - Follow / Lock-On: orbit around one student (drag orbit, wheel zoom, Tab / Shift+Tab next/prev)
 *  - Bird's-Eye     : top-down overview of the whole city (WASD pan, Q/E rotate, wheel zoom)
 *
 * Hot-keys: 1 = free, 2 = follow, 3 = overview. The same actions are available through the public
 * API for the Teacher UI. All maths lives in droneRig.ts (unit-tested, Three.js-free).
 */
import * as THREE from 'three';
import {
  computeDronePose,
  createDroneRig,
  DEFAULT_DRONE_LIMITS,
  lookByPixels,
  orbitFollowByPixels,
  panOverview,
  setFollowTarget,
  stepFreeFly,
  yawPitchFromDirection,
  zoomFollow,
  zoomOverview,
  type DroneBounds,
  type DroneLimits,
  type DroneMode,
  type DroneRigState,
} from './droneRig';
import { EventManager } from '../../systems/EventManager';
import { isTypingTarget } from './PlayerController';
import type { SceneManager } from './SceneManager';

export interface DroneStatus {
  mode: DroneMode;
  /** Student currently locked on (follow mode), otherwise null. */
  targetId: string | null;
  /** Speed multiplier chosen with the mouse wheel in free-fly. */
  speedScale: number;
}

export interface DroneTargets {
  /** All student ids that can be followed, in a stable order. */
  ids: () => string[];
  /** Write the student's world position into `out`; return false if the student is gone. */
  position: (id: string, out: THREE.Vector3) => boolean;
}

export class DroneCameraController {
  private readonly rig: DroneRigState = createDroneRig();
  private readonly limits: DroneLimits;
  private active = false;
  private targetId: string | null = null;
  private speedScale = 1;

  private readonly keys = new Set<string>();
  /** Touch input (virtual joystick + up/down buttons) so the teacher can fly from a phone/tablet. */
  private touch = { forward: 0, right: 0, up: 0 };
  private offJoystick: (() => void) | null = null;
  private dragging = false;
  private dragPointerId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private statusListener: ((s: DroneStatus) => void) | null = null;

  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly smoothLook = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();
  private readonly canvas: HTMLCanvasElement;

  constructor(
    private readonly sm: SceneManager,
    private readonly targets: DroneTargets,
    worldBounds: DroneBounds
  ) {
    this.canvas = sm.renderer.domElement;
    this.limits = {
      ...DEFAULT_DRONE_LIMITS,
      bounds: {
        minX: worldBounds.minX - 22,
        maxX: worldBounds.maxX + 22,
        minZ: worldBounds.minZ - 22,
        maxZ: worldBounds.maxZ + 22,
      },
    };
    this.offJoystick = EventManager.on('world:setVirtualJoystick', ({ vx, vy }) => {
      this.touch.right = vx;
      this.touch.forward = -vy;
    });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInputs);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  // ---------------------------------------------------------------------------------------
  // Public API (Teacher UI)
  // ---------------------------------------------------------------------------------------

  get isActive(): boolean {
    return this.active;
  }

  getStatus(): DroneStatus {
    return { mode: this.rig.mode, targetId: this.targetId, speedScale: this.speedScale };
  }

  onStatusChange(listener: ((s: DroneStatus) => void) | null): void {
    this.statusListener = listener;
    listener?.(this.getStatus());
  }

  /** Take over / release the main camera. */
  setActive(on: boolean): void {
    if (this.active === on) return;
    this.active = on;
    this.sm.setDroneView(on);
    this.clearInputs();
    if (on) {
      // Start from wherever the camera currently is so there is no visual jump.
      this.adoptCameraAsFreePose();
      const [lx, ly, lz] = this.lookPointOfCamera();
      this.smoothLook.set(lx, ly, lz);
      this.sm.camera.fov = 52;
      this.sm.camera.updateProjectionMatrix();
    } else {
      this.sm.camera.fov = 48;
      this.sm.camera.updateProjectionMatrix();
    }
    this.emitStatus();
  }

  setMode(mode: DroneMode): void {
    if (mode === this.rig.mode) return;
    if (mode === 'follow') {
      const id = this.targetId && this.targets.position(this.targetId, this.tmpTarget)
        ? this.targetId
        : this.pickNearestTarget();
      if (!id) return; // nobody to follow
      this.followStudent(id);
      return;
    }
    if (mode === 'free') this.adoptCameraAsFreePose();
    if (mode === 'overview') {
      // Keep the current map position under the camera.
      const cam = this.sm.camera.position;
      this.rig.overviewX = cam.x;
      this.rig.overviewZ = cam.z;
      this.rig.overviewHeight = THREE.MathUtils.clamp(
        Math.max(cam.y, this.limits.minOverviewHeight + 20),
        this.limits.minOverviewHeight,
        this.limits.maxOverviewHeight
      );
    }
    this.rig.mode = mode;
    this.targetId = null;
    this.emitStatus();
  }

  /** Lock the camera onto a student. */
  followStudent(id: string): boolean {
    if (!this.targets.position(id, this.tmpTarget)) return false;
    this.targetId = id;
    setFollowTarget(this.rig, this.tmpTarget.x, this.tmpTarget.y, this.tmpTarget.z);
    this.rig.mode = 'follow';
    this.emitStatus();
    return true;
  }

  /** Next / previous student while locked on (wraps around). */
  cycleTarget(step: 1 | -1 = 1): void {
    const ids = this.targets.ids();
    if (ids.length === 0) return;
    const idx = this.targetId ? ids.indexOf(this.targetId) : -1;
    const next = ids[(idx + step + ids.length) % ids.length];
    this.followStudent(next);
  }

  /** Jump to a world position in free-fly (e.g. "fly to this building"). */
  flyTo(x: number, z: number, height = 24): void {
    this.rig.x = x;
    this.rig.z = z + 18;
    this.rig.y = height;
    this.rig.vx = this.rig.vy = this.rig.vz = 0;
    const d = yawPitchFromDirection(0, -(height - 1), -18);
    this.rig.yaw = d.yaw;
    this.rig.pitch = d.pitch;
    this.rig.mode = 'free';
    this.targetId = null;
    this.emitStatus();
  }

  /** Free-fly camera placed at (x,y,z) looking at (lx,ly,lz); used to frame indoor rooms (lobby / exam hall). */
  jumpTo(x: number, y: number, z: number, lx: number, ly: number, lz: number): void {
    this.rig.x = x;
    this.rig.y = y;
    this.rig.z = z;
    this.rig.vx = this.rig.vy = this.rig.vz = 0;
    const d = yawPitchFromDirection(lx - x, ly - y, lz - z);
    this.rig.yaw = d.yaw;
    this.rig.pitch = d.pitch;
    this.rig.mode = 'free';
    this.targetId = null;
    this.emitStatus();
  }

  // ---------------------------------------------------------------------------------------
  // Per-frame
  // ---------------------------------------------------------------------------------------

  update(dt: number): void {
    if (!this.active) return;
    const rig = this.rig;

    // Lock-on: track the student; fall back to free-fly if they left.
    if (rig.mode === 'follow') {
      if (this.targetId && this.targets.position(this.targetId, this.tmpTarget)) {
        // Smooth the focus a little so remote-player jitter doesn't shake the camera.
        const k = 1 - Math.exp(-12 * dt);
        rig.targetX += (this.tmpTarget.x - rig.targetX) * k;
        rig.targetY += (this.tmpTarget.y - rig.targetY) * k;
        rig.targetZ += (this.tmpTarget.z - rig.targetZ) * k;
      } else {
        this.setMode('free');
      }
    }

    const k = this.keys;
    const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
    const axis = (pos: string, neg: string) => (k.has(pos) ? 1 : 0) - (k.has(neg) ? 1 : 0);
    const fwd = clamp1(axis('KeyW', 'KeyS') + this.touch.forward);
    const rgt = clamp1(axis('KeyD', 'KeyA') + this.touch.right);
    const upAxis = clamp1((k.has('Space') ? 1 : 0) - (k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0) + this.touch.up);

    if (rig.mode === 'free') {
      const limits = { ...this.limits, speed: this.limits.speed * this.speedScale };
      stepFreeFly(
        rig,
        {
          forward: fwd,
          right: rgt,
          up: upAxis,
          boost: k.has('ControlLeft') || k.has('ControlRight'),
        },
        dt,
        limits
      );
    } else if (rig.mode === 'overview') {
      const panSpeed = rig.overviewHeight * 0.55 * dt;
      panOverview(rig, rgt, fwd, panSpeed, this.limits);
      rig.overviewYaw += axis('KeyQ', 'KeyE') * dt * 1.2;
      const zoomDir = upAxis;
      if (zoomDir !== 0) zoomOverview(rig, zoomDir * dt * 48, this.limits);
    }

    const pose = computeDronePose(rig);
    this.desiredPos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    this.desiredLook.set(pose.look[0], pose.look[1], pose.look[2]);

    // Free-fly is already inertial, so follow it tightly; other modes glide between positions.
    const camera = this.sm.camera;
    const posK = rig.mode === 'free' ? 1 : 1 - Math.exp(-9 * dt);
    const lookK = rig.mode === 'free' ? 1 : 1 - Math.exp(-11 * dt);
    camera.position.lerp(this.desiredPos, posK);
    this.smoothLook.lerp(this.desiredLook, lookK);
    camera.lookAt(this.smoothLook);
  }

  // ---------------------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------------------

  private lookPointOfCamera(): [number, number, number] {
    const cam = this.sm.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    return [cam.position.x + dir.x * 10, cam.position.y + dir.y * 10, cam.position.z + dir.z * 10];
  }

  /** Copy the camera's current position/orientation into the free-fly rig. */
  private adoptCameraAsFreePose(): void {
    const cam = this.sm.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const yp = yawPitchFromDirection(dir.x, dir.y, dir.z);
    const rig = this.rig;
    rig.x = THREE.MathUtils.clamp(cam.position.x, this.limits.bounds.minX, this.limits.bounds.maxX);
    rig.y = THREE.MathUtils.clamp(cam.position.y, this.limits.minY, this.limits.maxY);
    rig.z = THREE.MathUtils.clamp(cam.position.z, this.limits.bounds.minZ, this.limits.bounds.maxZ);
    rig.vx = rig.vy = rig.vz = 0;
    rig.yaw = yp.yaw;
    rig.pitch = yp.pitch;
    rig.mode = 'free';
    this.targetId = null;
  }

  private pickNearestTarget(): string | null {
    const ids = this.targets.ids();
    let best: string | null = null;
    let bestD = Infinity;
    const cam = this.sm.camera.position;
    for (const id of ids) {
      if (!this.targets.position(id, this.tmpTarget)) continue;
      const d = this.tmpTarget.distanceToSquared(cam);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  private emitStatus(): void {
    this.statusListener?.(this.getStatus());
  }

  // ---------------------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------------------

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.active || isTypingTarget(e.target)) return;
    this.keys.add(e.code);
    switch (e.code) {
      case 'Digit1':
        this.setMode('free');
        break;
      case 'Digit2':
        this.setMode('follow');
        break;
      case 'Digit3':
        this.setMode('overview');
        break;
      case 'Tab':
        e.preventDefault();
        if (this.rig.mode !== 'follow') this.setMode('follow');
        else this.cycleTarget(e.shiftKey ? -1 : 1);
        break;
      case 'Space':
        e.preventDefault(); // don't scroll the page
        break;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  /** Up (+1) / down (-1) / released (0) from on-screen buttons. */
  setTouchVertical(dir: -1 | 0 | 1): void {
    this.touch.up = dir;
  }

  private readonly clearInputs = (): void => {
    this.keys.clear();
    this.touch = { forward: 0, right: 0, up: 0 };
    this.dragging = false;
    this.dragPointerId = null;
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (!this.active) return;
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.active || !this.dragging || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    if (this.rig.mode === 'free') lookByPixels(this.rig, dx, dy);
    else if (this.rig.mode === 'follow') orbitFollowByPixels(this.rig, dx, dy);
    else if (this.rig.mode === 'overview') {
      // Grab-and-drag the map.
      const scale = this.rig.overviewHeight * 0.0016;
      panOverview(this.rig, -dx, dy, scale, this.limits);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPointerId) {
      this.dragging = false;
      this.dragPointerId = null;
    }
  };

  private readonly onContextMenu = (e: Event): void => {
    if (this.active) e.preventDefault();
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.active) return;
    e.preventDefault();
    if (this.rig.mode === 'free') {
      // Wheel = cruise speed.
      this.speedScale = THREE.MathUtils.clamp(this.speedScale * (e.deltaY > 0 ? 0.88 : 1.14), 0.25, 4);
      this.emitStatus();
    } else if (this.rig.mode === 'follow') {
      zoomFollow(this.rig, e.deltaY * 0.012, this.limits);
    } else {
      zoomOverview(this.rig, e.deltaY * 0.08, this.limits);
    }
  };

  dispose(): void {
    this.offJoystick?.();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.statusListener = null;
  }
}
