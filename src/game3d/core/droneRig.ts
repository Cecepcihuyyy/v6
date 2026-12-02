/**
 * Pure (Three.js-free) state + math for the Teacher drone camera.
 *
 * Three modes:
 *  - free      : free-fly (WASD move, Space up, Shift down, drag to look)
 *  - follow    : lock-on orbit around one student (drag orbit, wheel zoom)
 *  - overview  : bird's-eye view above the city (WASD pan, Q/E rotate, wheel/Space/Shift zoom)
 *
 * Conventions match cameraRig.ts: yaw 0 looks toward -Z, forward = (-sin yaw, 0, -cos yaw),
 * right = (cos yaw, 0, -sin yaw); positive pitch looks up.
 */
import { clampVal } from './math';

export type DroneMode = 'free' | 'follow' | 'overview';

export interface DroneBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DroneLimits {
  minY: number;
  maxY: number;
  bounds: DroneBounds;
  /** Free-fly cruise speed (m/s). */
  speed: number;
  boostMultiplier: number;
  minFollowDist: number;
  maxFollowDist: number;
  minOverviewHeight: number;
  maxOverviewHeight: number;
}

export const DEFAULT_DRONE_LIMITS: DroneLimits = {
  minY: 2.5,
  maxY: 110,
  bounds: { minX: -70, maxX: 70, minZ: -58, maxZ: 58 },
  speed: 18,
  boostMultiplier: 2.6,
  minFollowDist: 3,
  maxFollowDist: 28,
  minOverviewHeight: 30,
  maxOverviewHeight: 120,
};

export interface DroneRigState {
  mode: DroneMode;

  // Free-fly
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;

  // Follow / lock-on
  followYaw: number;
  followPitch: number;
  followDist: number;
  /** Last known focus (target) position; the controller refreshes it every frame. */
  targetX: number;
  targetY: number;
  targetZ: number;

  // Overview
  overviewX: number;
  overviewZ: number;
  overviewHeight: number;
  overviewYaw: number;
}

export interface DronePose {
  pos: [number, number, number];
  look: [number, number, number];
}

export interface FreeFlyInput {
  /** -1..1 (W = +1) */
  forward: number;
  /** -1..1 (D = +1) */
  right: number;
  /** -1..1 (Space = +1, Shift = -1) */
  up: number;
  boost?: boolean;
}

export const MAX_PITCH_UP = 1.2;
export const MAX_PITCH_DOWN = -1.5;
const FOLLOW_FOCUS_HEIGHT = 1.25;
/** Tilt (as a fraction of height) that keeps the top-down view away from the lookAt singularity. */
const OVERVIEW_TILT = 0.07;

export function createDroneRig(overrides: Partial<DroneRigState> = {}): DroneRigState {
  return {
    mode: 'free',
    x: 0,
    y: 26,
    z: 38,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.52,
    followYaw: 0.4,
    followPitch: 0.45,
    followDist: 9,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    overviewX: 0,
    overviewZ: 0,
    overviewHeight: 78,
    overviewYaw: 0,
    ...overrides,
  };
}

/** Unit forward vector (including pitch) for a yaw/pitch pair. */
export function forwardVector(yaw: number, pitch: number): [number, number, number] {
  const cp = Math.cos(pitch);
  return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}

/** Derive yaw/pitch that look along (dx,dy,dz); used to keep the view continuous on mode switches. */
export function yawPitchFromDirection(
  dx: number,
  dy: number,
  dz: number
): { yaw: number; pitch: number } {
  const horiz = Math.hypot(dx, dz);
  return {
    yaw: horiz > 1e-6 ? Math.atan2(-dx, -dz) : 0,
    pitch: clampVal(Math.atan2(dy, horiz), MAX_PITCH_DOWN, MAX_PITCH_UP),
  };
}

export function stepFreeFly(
  rig: DroneRigState,
  input: FreeFlyInput,
  dt: number,
  limits: DroneLimits = DEFAULT_DRONE_LIMITS
): void {
  const fx = -Math.sin(rig.yaw);
  const fz = -Math.cos(rig.yaw);
  const rx = Math.cos(rig.yaw);
  const rz = -Math.sin(rig.yaw);

  let wx = fx * input.forward + rx * input.right;
  let wz = fz * input.forward + rz * input.right;
  let wy = input.up;
  const len = Math.hypot(wx, wy, wz);
  if (len > 1) {
    wx /= len;
    wy /= len;
    wz /= len;
  }

  const speed = limits.speed * (input.boost ? limits.boostMultiplier : 1);
  // Velocity damping gives the drone a slight inertia; stops quickly when keys are released.
  const blend = 1 - Math.exp(-7 * dt);
  rig.vx += (wx * speed - rig.vx) * blend;
  rig.vy += (wy * speed - rig.vy) * blend;
  rig.vz += (wz * speed - rig.vz) * blend;

  rig.x = clampVal(rig.x + rig.vx * dt, limits.bounds.minX, limits.bounds.maxX);
  rig.y = clampVal(rig.y + rig.vy * dt, limits.minY, limits.maxY);
  rig.z = clampVal(rig.z + rig.vz * dt, limits.bounds.minZ, limits.bounds.maxZ);
}

export function lookByPixels(rig: DroneRigState, dx: number, dy: number): void {
  rig.yaw -= dx * 0.0042;
  rig.pitch = clampVal(rig.pitch - dy * 0.0042, MAX_PITCH_DOWN, MAX_PITCH_UP);
}

export function setFollowTarget(rig: DroneRigState, x: number, y: number, z: number): void {
  rig.targetX = x;
  rig.targetY = y;
  rig.targetZ = z;
}

export function orbitFollowByPixels(rig: DroneRigState, dx: number, dy: number): void {
  rig.followYaw -= dx * 0.0055;
  rig.followPitch = clampVal(rig.followPitch + dy * 0.0045, -0.1, 1.38);
}

export function zoomFollow(
  rig: DroneRigState,
  delta: number,
  limits: DroneLimits = DEFAULT_DRONE_LIMITS
): void {
  rig.followDist = clampVal(rig.followDist + delta, limits.minFollowDist, limits.maxFollowDist);
}

export function panOverview(
  rig: DroneRigState,
  right: number,
  forward: number,
  amount: number,
  limits: DroneLimits = DEFAULT_DRONE_LIMITS
): void {
  const fx = -Math.sin(rig.overviewYaw);
  const fz = -Math.cos(rig.overviewYaw);
  const rx = Math.cos(rig.overviewYaw);
  const rz = -Math.sin(rig.overviewYaw);
  rig.overviewX = clampVal(
    rig.overviewX + (rx * right + fx * forward) * amount,
    limits.bounds.minX,
    limits.bounds.maxX
  );
  rig.overviewZ = clampVal(
    rig.overviewZ + (rz * right + fz * forward) * amount,
    limits.bounds.minZ,
    limits.bounds.maxZ
  );
}

export function zoomOverview(
  rig: DroneRigState,
  delta: number,
  limits: DroneLimits = DEFAULT_DRONE_LIMITS
): void {
  rig.overviewHeight = clampVal(
    rig.overviewHeight + delta,
    limits.minOverviewHeight,
    limits.maxOverviewHeight
  );
}

/** Where the camera should be this frame (before the controller's smoothing). */
export function computeDronePose(rig: DroneRigState): DronePose {
  if (rig.mode === 'follow') {
    const fy = rig.targetY + FOLLOW_FOCUS_HEIGHT;
    const cp = Math.cos(rig.followPitch);
    return {
      pos: [
        rig.targetX + Math.sin(rig.followYaw) * cp * rig.followDist,
        fy + Math.sin(rig.followPitch) * rig.followDist,
        rig.targetZ + Math.cos(rig.followYaw) * cp * rig.followDist,
      ],
      look: [rig.targetX, fy, rig.targetZ],
    };
  }

  if (rig.mode === 'overview') {
    const tilt = rig.overviewHeight * OVERVIEW_TILT;
    return {
      pos: [
        rig.overviewX + Math.sin(rig.overviewYaw) * tilt,
        rig.overviewHeight,
        rig.overviewZ + Math.cos(rig.overviewYaw) * tilt,
      ],
      look: [rig.overviewX, 0, rig.overviewZ],
    };
  }

  const f = forwardVector(rig.yaw, rig.pitch);
  return {
    pos: [rig.x, rig.y, rig.z],
    look: [rig.x + f[0] * 10, rig.y + f[1] * 10, rig.z + f[2] * 10],
  };
}
