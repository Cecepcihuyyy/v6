/**
 * PlayerController: everything about the local student avatar.
 *  - input (keyboard, mouse / touch gestures, virtual joystick, HUD camera events)
 *  - third-person camera rig (orbit / zoom / pan, wall-occlusion pull-in, interior clamping)
 *  - movement, collision and the procedural walk / idle animation
 *  - reporting tile & district changes to the rest of the game
 */
import * as THREE from 'three';
import { getDistrictAtTile } from '../../shared/rules';
import { EventManager } from '../../systems/EventManager';
import type { DistrictId, PlayerAvatarGender } from '../../types/game';
import {
  clamp,
  computeCameraPose,
  createCameraRig,
  DEFAULT_INDOOR_VIEW,
  DEFAULT_OUTDOOR_VIEW,
  INDOOR_LIMITS,
  isPanned,
  OUTDOOR_LIMITS,
  orbitByPixels,
  panByDirection,
  panByPixels,
  resetPan,
  resetView,
  stepCameraRig,
  zoomBy,
} from '../cameraRig';
import { createStudentCharacter3D, type ArticulatedCharacterRig } from '../models3d';
import {
  resolveCircleAabbCollision,
  tileToWorld3d,
  world3dToTile,
} from '../worldLayout3d';
import { advanceWalkPhase, applyWalkPose, settleToIdle } from './characterAnimation';
import { clampToRoomBounds, clampVal, wrapAngle } from './math';
import type { SceneManager } from './SceneManager';
import type { LiveRef, LocalPlayerNetState, PlayerWorldView } from './types';

export interface PlayerCallbacks {
  /** [E] / HUD interact button. */
  onInteract: () => void;
  /** Key pressed while the opening cutscene is running (Esc = skip, Enter/Space = next caption). */
  onCutsceneKey: (e: KeyboardEvent) => void;
}

type DragMode = 'none' | 'orbit' | 'pan' | 'pinch';

/** Do not hijack WASD / Space while the user types in a form (chat, HOTS essay answers...). */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

export class PlayerController {
  rig: ArticulatedCharacterRig;
  /** Third-person camera rig (orbit + zoom + pan), see cameraRig.ts. */
  readonly cam = createCameraRig(DEFAULT_OUTDOOR_VIEW);

  private enabled = true;
  private inputFrozen = false;
  private joystick = { vx: 0, vy: 0 };
  private readonly keys = new Set<string>();
  private sprintHeld = false;

  // Pointer gestures: left-drag orbit, right/middle/Shift-drag pan, two-finger pan + pinch zoom.
  private dragMode: DragMode = 'none';
  private dragPointerId: number | null = null;
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastPinchDist = 0;
  private lastPinchMidX = 0;
  private lastPinchMidY = 0;

  private builtGender: PlayerAvatarGender;
  private yaw = 0;
  private walkPhase = 0;
  private currentSpeed = 0;
  private moveDirX = 0;
  private moveDirZ = 1;
  private lastTileEmit = { x: -1, y: -1 };
  private lastDistrict: DistrictId = 'kota_baghdad';
  private lastPannedEmit = false;

  private readonly camDesiredPos = new THREE.Vector3();
  private readonly camLookTarget = new THREE.Vector3();
  private readonly camRayDir = new THREE.Vector3();
  private readonly camRayOrigin = new THREE.Vector3();
  private readonly camRaycaster = new THREE.Raycaster();
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchRight = new THREE.Vector3();

  private readonly unsubs: Array<() => void> = [];
  private readonly canvas: HTMLCanvasElement;

  constructor(
    private readonly sm: SceneManager,
    private readonly world: PlayerWorldView,
    private readonly live: LiveRef,
    private readonly callbacks: PlayerCallbacks
  ) {
    this.canvas = sm.renderer.domElement;
    this.builtGender = live.current.playerGender;
    this.rig = createStudentCharacter3D(this.builtGender);

    const start = tileToWorld3d(live.current.initialTile.x, live.current.initialTile.y);
    const safeStart = resolveCircleAabbCollision(start.x, start.z, 0.52, world.colliders);
    this.rig.root.position.set(safeStart.x, 0, safeStart.z);
    world.group.add(this.rig.root);

    this.bindEvents();
  }

  // ---------------------------------------------------------------------------------------
  // Public state
  // ---------------------------------------------------------------------------------------

  get position(): THREE.Vector3 {
    return this.rig.root.position;
  }

  get isInputFrozen(): boolean {
    return this.inputFrozen;
  }

  getNetState(): LocalPlayerNetState {
    const p = this.rig.root.position;
    return {
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: this.yaw,
      speed: this.currentSpeed,
      interiorId: this.world.activeInterior?.def.buildingId ?? null,
    };
  }

  /** Disabled for the teacher: the avatar is hidden and all player input is ignored. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.rig.root.visible = on;
    if (!on) this.clearInputs();
  }

  /** Rebuild the avatar when the player picks another character in the select modal. */
  syncGender(): void {
    const gender = this.live.current.playerGender;
    if (gender === this.builtGender) return;
    this.builtGender = gender;
    const oldPos = this.rig.root.position.clone();
    const oldRotY = this.rig.root.rotation.y;
    const parent = this.world.activeInterior ? this.world.activeInterior.group : this.world.group;
    parent.remove(this.rig.root);
    this.rig = createStudentCharacter3D(gender);
    this.rig.root.position.copy(oldPos);
    this.rig.root.rotation.y = oldRotY;
    this.rig.root.visible = this.enabled;
    parent.add(this.rig.root);
  }

  // ---------------------------------------------------------------------------------------
  // Placement (called by WorldManager / GameEngine when the player changes space)
  // ---------------------------------------------------------------------------------------

  placeInInterior(interiorGroup: THREE.Object3D, spawnX: number, spawnZ: number): void {
    interiorGroup.add(this.rig.root);
    this.currentSpeed = 0;
    this.keys.clear();
    this.yaw = Math.PI;
    this.rig.root.position.set(spawnX, 0, spawnZ);
    this.rig.root.rotation.y = this.yaw;

    this.cam.yawTarget = 0;
    this.cam.pitchTarget = 0.28;
    this.cam.distTarget = Math.min(this.cam.distTarget, 4.6);
    resetPan(this.cam, true);
  }

  placeOutdoors(doorX: number, doorZ: number, facingYaw: number): void {
    this.world.group.add(this.rig.root);
    this.currentSpeed = 0;
    this.keys.clear();
    const safeOut = resolveCircleAabbCollision(doorX, doorZ, 0.52, this.world.colliders);
    this.yaw = facingYaw;
    this.rig.root.position.set(safeOut.x, 0, safeOut.z);
    this.rig.root.rotation.y = this.yaw;

    this.cam.pitchTarget = DEFAULT_OUTDOOR_VIEW.pitch;
    this.cam.distTarget = DEFAULT_OUTDOOR_VIEW.dist;
    resetPan(this.cam, true);
  }

  teleportToWorld(x: number, z: number): void {
    const safe = resolveCircleAabbCollision(x, z, 0.52, this.world.colliders);
    this.rig.root.position.set(safe.x, 0, safe.z);
    resetPan(this.cam, true);
  }

  // ---------------------------------------------------------------------------------------
  // Cutscene hand-over
  // ---------------------------------------------------------------------------------------

  /** Camera pose a normal gameplay frame would have right now (the fly-in lands exactly on it). */
  gameplayCameraPose(): { pos: [number, number, number]; look: [number, number, number] } {
    const probe = createCameraRig(DEFAULT_OUTDOOR_VIEW);
    return computeCameraPose(probe, this.rig.root.position.x, this.rig.root.position.z);
  }

  /** Reset the rig to the default outdoor view with no smoothing lag. */
  private snapCamRig(): void {
    resetView(this.cam, DEFAULT_OUTDOOR_VIEW);
    resetPan(this.cam, true);
    this.cam.yaw = this.cam.yawTarget;
    this.cam.pitch = this.cam.pitchTarget;
    this.cam.dist = this.cam.distTarget;
  }

  prepareForArrival(): void {
    this.snapCamRig();
    this.yaw = 0;
    this.rig.root.rotation.y = this.yaw;
    this.rig.root.position.y = 0;
  }

  /** Put the main camera exactly where gameplay starts (end of the cutscene). */
  snapCameraToGameplay(): void {
    this.snapCamRig();
    const pose = this.gameplayCameraPose();
    const camera = this.sm.camera;
    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    camera.fov = 48;
    camera.updateProjectionMatrix();
    camera.lookAt(pose.look[0], pose.look[1], pose.look[2]);
  }

  // ---------------------------------------------------------------------------------------
  // Per-frame update (called by GameEngine in this order)
  // ---------------------------------------------------------------------------------------

  /** Keyboard camera (Q/R orbit, IJKL pan), sprint flag and camera-rig smoothing. */
  updateCameraInput(dt: number): void {
    const keys = this.keys;
    if (!this.inputFrozen) {
      if (keys.has('KeyQ')) this.cam.yawTarget += dt * 1.85;
      if (keys.has('KeyR')) this.cam.yawTarget -= dt * 1.85;
      const panR = (keys.has('KeyL') ? 1 : 0) - (keys.has('KeyJ') ? 1 : 0);
      const panF = (keys.has('KeyI') ? 1 : 0) - (keys.has('KeyK') ? 1 : 0);
      if (panR !== 0 || panF !== 0) {
        panByDirection(this.cam, panR, panF, dt * 11, this.camLimits());
      }
      this.sprintHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    } else {
      this.sprintHeld = false;
    }
    stepCameraRig(this.cam, dt);

    const nowPanned = isPanned(this.cam);
    if (nowPanned !== this.lastPannedEmit) {
      this.lastPannedEmit = nowPanned;
      EventManager.emit('world:cameraState', { panned: nowPanned });
    }
  }

  /** Damped movement, collision and the multi-joint gait. */
  updateMovement(dt: number, idleClock: number): void {
    const interior = this.world.activeInterior;
    const rig = this.rig;

    let moveX = this.joystick.vx;
    let moveY = this.joystick.vy;
    if (!this.inputFrozen) {
      const k = this.keys;
      if (k.has('KeyA') || k.has('ArrowLeft')) moveX -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) moveX += 1;
      if (k.has('KeyW') || k.has('ArrowUp')) moveY -= 1;
      if (k.has('KeyS') || k.has('ArrowDown')) moveY += 1;
    } else {
      moveX = 0;
      moveY = 0;
    }

    const baseSpeed = interior ? 5.6 : 7.8;
    const maxSpeed = baseSpeed * (this.sprintHeld ? 1.5 : 1);
    const len = Math.hypot(moveX, moveY);
    const hasInput = len > 0.05;

    if (hasInput) {
      const nx = moveX / Math.max(1, len);
      const ny = moveY / Math.max(1, len);
      const camYaw = this.cam.yaw;
      this.scratchForward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      this.scratchRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

      const targetDirX = this.scratchRight.x * nx - this.scratchForward.x * ny;
      const targetDirZ = this.scratchRight.z * nx - this.scratchForward.z * ny;
      const dirLen = Math.hypot(targetDirX, targetDirZ) || 1;
      const dirBlend = 1 - Math.exp(-14 * dt);
      this.moveDirX += (targetDirX / dirLen - this.moveDirX) * dirBlend;
      this.moveDirZ += (targetDirZ / dirLen - this.moveDirZ) * dirBlend;

      const accel = 1 - Math.exp(-10 * dt);
      this.currentSpeed += (maxSpeed * Math.min(1, len) - this.currentSpeed) * accel;
    } else {
      const decel = 1 - Math.exp(-12 * dt);
      this.currentSpeed *= 1 - decel;
      if (this.currentSpeed < 0.04) this.currentSpeed = 0;
    }

    const speedRatio = Math.min(1, this.currentSpeed / baseSpeed);
    const gaitRatio = Math.min(1.5, this.currentSpeed / baseSpeed);

    if (this.currentSpeed > 0.05) {
      const moveLen = Math.hypot(this.moveDirX, this.moveDirZ) || 1;
      const ux = this.moveDirX / moveLen;
      const uz = this.moveDirZ / moveLen;
      const worldDx = ux * this.currentSpeed * dt;
      const worldDz = uz * this.currentSpeed * dt;

      const subSteps = dt > 0.12 ? 3 : 1;
      for (let s = 0; s < subSteps; s += 1) {
        if (interior) {
          const resolvedFurn = resolveCircleAabbCollision(
            rig.root.position.x + worldDx / subSteps,
            rig.root.position.z + worldDz / subSteps,
            0.48,
            interior.colliders
          );
          const clamped = clampToRoomBounds(resolvedFurn.x, resolvedFurn.z, 0.48, interior.bounds);
          rig.root.position.x = clamped.x;
          rig.root.position.z = clamped.z;
        } else {
          const resolved = resolveCircleAabbCollision(
            rig.root.position.x + worldDx / subSteps,
            rig.root.position.z + worldDz / subSteps,
            0.52,
            this.world.colliders
          );
          rig.root.position.x = resolved.x;
          rig.root.position.z = resolved.z;
        }
      }

      const targetYaw = Math.atan2(ux, uz);
      this.yaw += wrapAngle(targetYaw - this.yaw) * (1 - Math.exp(-13 * dt));
      rig.root.rotation.y = this.yaw;

      this.walkPhase = advanceWalkPhase(this.walkPhase, dt, gaitRatio);
      applyWalkPose(rig, this.walkPhase, speedRatio);
    } else {
      settleToIdle(rig, dt, idleClock);
    }
  }

  /** Emit tile / district changes (outdoors only). */
  emitTileChange(): void {
    if (this.world.activeInterior) return;
    const p = this.rig.root.position;
    const tile = world3dToTile(p.x, p.z);
    const district = getDistrictAtTile(tile.tileX, tile.tileY);
    if (
      tile.tileX !== this.lastTileEmit.x ||
      tile.tileY !== this.lastTileEmit.y ||
      district !== this.lastDistrict
    ) {
      this.lastTileEmit = { x: tile.tileX, y: tile.tileY };
      this.lastDistrict = district;
      EventManager.emit('world:playerMoved', {
        tileX: tile.tileX,
        tileY: tile.tileY,
        district,
      });
    }
  }

  /** Damped spherical orbit + pitch + zoom + pan third-person camera. */
  updateCamera(dt: number): void {
    const interior = this.world.activeInterior;
    const camera = this.sm.camera;
    const px = this.rig.root.position.x;
    const pz = this.rig.root.position.z;

    const activeDist = interior
      ? clamp(this.cam.dist, 4.2, interior.def.roomDepth * 0.72)
      : this.cam.dist;
    const pose = computeCameraPose(this.cam, px, pz, activeDist);

    this.camDesiredPos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    this.camLookTarget.set(pose.look[0], pose.look[1], pose.look[2]);
    if (interior) {
      // Panning may never push the view outside the room
      this.camLookTarget.x = clamp(
        this.camLookTarget.x,
        -interior.def.roomWidth * 0.5 + 0.4,
        interior.def.roomWidth * 0.5 - 0.4
      );
      this.camLookTarget.z = clamp(
        this.camLookTarget.z,
        -interior.def.roomDepth * 0.5 + 0.4,
        interior.def.roomDepth * 0.5 - 0.4
      );
    }

    if (!interior) {
      this.camRayOrigin.set(pose.focusX, 1.5, pose.focusZ);
      this.camRayDir.subVectors(this.camDesiredPos, this.camRayOrigin);
      const targetDist = this.camRayDir.length();
      if (targetDist > 0.1) {
        this.camRayDir.divideScalar(targetDist);
        this.camRaycaster.set(this.camRayOrigin, this.camRayDir);
        this.camRaycaster.far = targetDist;
        const hits = this.camRaycaster.intersectObjects(this.world.occluders, true);
        if (hits.length > 0 && hits[0].distance < targetDist) {
          const safeDist = Math.max(2.6, hits[0].distance - 0.65);
          this.camDesiredPos.copy(this.camRayOrigin).addScaledVector(this.camRayDir, safeDist);
        }
      }
    } else {
      // Keep indoor camera cleanly inside all walls and below timber rafters
      this.camDesiredPos.x = clampVal(
        this.camDesiredPos.x,
        -interior.def.roomWidth * 0.5 + 0.55,
        interior.def.roomWidth * 0.5 - 0.55
      );
      this.camDesiredPos.z = clampVal(
        this.camDesiredPos.z,
        -interior.def.roomDepth * 0.5 + 0.55,
        interior.def.roomDepth * 0.5 - 0.45
      );
      this.camDesiredPos.y = clampVal(this.camDesiredPos.y, 1.4, interior.def.roomHeight - 0.55);
    }

    const camSmooth = 1 - Math.exp(-10 * dt);
    camera.position.lerp(this.camDesiredPos, camSmooth);
    camera.lookAt(this.camLookTarget);
  }

  // ---------------------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------------------

  private camLimits() {
    return this.world.activeInterior ? INDOOR_LIMITS : OUTDOOR_LIMITS;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.clearInputs);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    this.unsubs.push(
      EventManager.on('world:setInputFrozen', ({ frozen }) => {
        this.inputFrozen = frozen;
        if (frozen) this.clearInputs();
      }),
      EventManager.on('world:setVirtualJoystick', ({ vx, vy }) => {
        this.joystick = { vx, vy };
      }),
      EventManager.on(
        'world:cameraAdjust',
        ({ yawDelta, zoomDelta, panRight, panForward, resetPan: recentre, reset }) => {
          if (!this.enabled) return;
          if (reset) {
            resetView(this.cam, this.world.activeInterior ? DEFAULT_INDOOR_VIEW : DEFAULT_OUTDOOR_VIEW);
            return;
          }
          if (recentre) resetPan(this.cam);
          if (typeof yawDelta === 'number') this.cam.yawTarget += yawDelta;
          if (typeof zoomDelta === 'number') zoomBy(this.cam, zoomDelta, this.camLimits());
          if (typeof panRight === 'number' || typeof panForward === 'number') {
            panByDirection(this.cam, 1, 0, panRight ?? 0, this.camLimits());
            panByDirection(this.cam, 0, 1, panForward ?? 0, this.camLimits());
          }
        }
      )
    );
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || isTypingTarget(e.target)) return;
    if (this.live.current.cutsceneActive) {
      this.callbacks.onCutsceneKey(e);
      return;
    }
    const code = e.code;
    this.keys.add(code);
    if (code === 'KeyE' && !this.inputFrozen) {
      e.preventDefault();
      this.callbacks.onInteract();
    }
    if (code === 'KeyC' && !this.inputFrozen) {
      resetPan(this.cam);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly clearInputs = (): void => {
    this.keys.clear();
    this.activePointers.clear();
    this.dragMode = 'none';
    this.dragPointerId = null;
  };

  private beginPinch(): void {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return;
    this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    this.lastPinchMidX = (pts[0].x + pts[1].x) / 2;
    this.lastPinchMidY = (pts[0].y + pts[1].y) / 2;
    this.dragMode = 'pinch';
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'mouse') {
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        this.dragMode = 'pan';
      } else if (e.button === 0) {
        this.dragMode = e.shiftKey ? 'pan' : 'orbit';
      } else {
        return;
      }
      this.dragPointerId = e.pointerId;
    } else if (this.activePointers.size >= 2) {
      this.beginPinch();
    } else {
      this.dragMode = 'orbit';
      this.dragPointerId = e.pointerId;
    }
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const tracked = this.activePointers.get(e.pointerId);
    if (tracked) {
      tracked.x = e.clientX;
      tracked.y = e.clientY;
    }
    if (
      !this.enabled ||
      this.dragMode === 'none' ||
      this.live.current.cutsceneActive ||
      this.inputFrozen
    ) {
      return;
    }

    if (this.dragMode === 'pinch') {
      const pts = Array.from(this.activePointers.values());
      if (pts.length < 2) return;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      panByPixels(this.cam, midX - this.lastPinchMidX, midY - this.lastPinchMidY, this.camLimits());
      zoomBy(this.cam, -(dist - this.lastPinchDist) * 0.025, this.camLimits());
      this.lastPinchDist = dist;
      this.lastPinchMidX = midX;
      this.lastPinchMidY = midY;
      return;
    }

    if (this.dragPointerId !== null && e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.dragMode === 'pan') panByPixels(this.cam, dx, dy, this.camLimits());
    else orbitByPixels(this.cam, dx, dy, this.camLimits());
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.dragMode = 'none';
      this.dragPointerId = null;
    } else if (this.dragMode === 'pinch' && this.activePointers.size === 1) {
      const [id, pt] = Array.from(this.activePointers.entries())[0];
      this.dragMode = 'orbit';
      this.dragPointerId = id;
      this.lastPointerX = pt.x;
      this.lastPointerY = pt.y;
    } else if (e.pointerId === this.dragPointerId) {
      this.dragMode = 'none';
      this.dragPointerId = null;
    }
  };

  private readonly onContextMenu = (e: Event): void => {
    if (this.enabled) e.preventDefault();
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.enabled || this.live.current.cutsceneActive || this.inputFrozen) return;
    e.preventDefault();
    zoomBy(this.cam, e.deltaY * 0.006, this.camLimits());
  };

  dispose(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs.length = 0;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.clearInputs);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }
}
