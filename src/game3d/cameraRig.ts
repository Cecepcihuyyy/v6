/**
 * Pure (Three.js-free) third-person camera rig with orbit, zoom and PAN (pergeseran kamera).
 *
 * Pan is stored as a world-space offset from the player, so the camera keeps following
 * the player while the view is shifted ("free look"). The offset is clamped to a radius
 * so the player can never lose the character.
 */

export interface CameraRigState {
  yaw: number;
  yawTarget: number;
  pitch: number;
  pitchTarget: number;
  dist: number;
  distTarget: number;
  /** Pan offset (world meters) relative to the player, smoothed value. */
  panX: number;
  panZ: number;
  /** Pan offset target. */
  panTargetX: number;
  panTargetZ: number;
}

export interface CameraLimits {
  minDist: number;
  maxDist: number;
  minPitch: number;
  maxPitch: number;
  /** Max distance (meters) the view may be shifted away from the player. */
  maxPanRadius: number;
}

export const OUTDOOR_LIMITS: CameraLimits = {
  minDist: 5.2,
  maxDist: 15.5,
  minPitch: 0.18,
  maxPitch: 0.95,
  maxPanRadius: 15,
};

export const INDOOR_LIMITS: CameraLimits = {
  minDist: 4.2,
  maxDist: 8.5,
  minPitch: 0.18,
  maxPitch: 0.95,
  maxPanRadius: 3.4,
};

export const DEFAULT_OUTDOOR_VIEW = { yaw: 0.12, pitch: 0.36, dist: 9.8 } as const;
export const DEFAULT_INDOOR_VIEW = { yaw: 0, pitch: 0.42, dist: 6.2 } as const;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createCameraRig(
  view: { yaw: number; pitch: number; dist: number } = DEFAULT_OUTDOOR_VIEW
): CameraRigState {
  return {
    yaw: view.yaw,
    yawTarget: view.yaw,
    pitch: view.pitch,
    pitchTarget: view.pitch,
    dist: view.dist,
    distTarget: view.dist,
    panX: 0,
    panZ: 0,
    panTargetX: 0,
    panTargetZ: 0,
  };
}

/** Unit vector (world XZ) pointing to the camera's right. */
export function cameraRight(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

/** Unit vector (world XZ) pointing away from the camera, "into the screen". */
export function cameraForward(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Clamp the pan target inside a circle of `maxPanRadius` meters. */
export function clampPanTarget(state: CameraRigState, limits: CameraLimits): void {
  const len = Math.hypot(state.panTargetX, state.panTargetZ);
  if (len > limits.maxPanRadius) {
    const k = limits.maxPanRadius / len;
    state.panTargetX *= k;
    state.panTargetZ *= k;
  }
}

/** Mouse / touch orbit: horizontal drag rotates, vertical drag tilts. */
export function orbitByPixels(
  state: CameraRigState,
  dx: number,
  dy: number,
  limits: CameraLimits
): void {
  state.yawTarget -= dx * 0.0065;
  state.pitchTarget = clamp(state.pitchTarget + dy * 0.0045, limits.minPitch, limits.maxPitch);
}

export function zoomBy(state: CameraRigState, delta: number, limits: CameraLimits): void {
  state.distTarget = clamp(state.distTarget + delta, limits.minDist, limits.maxDist);
}

/**
 * "Grab the ground" pan: dragging right moves the scene right (camera shifts left),
 * dragging down reveals what lies farther away. Speed scales with zoom distance.
 */
export function panByPixels(
  state: CameraRigState,
  dx: number,
  dy: number,
  limits: CameraLimits
): void {
  const scale = Math.max(0.6, state.dist) * 0.0022;
  const right = cameraRight(state.yaw);
  const fwd = cameraForward(state.yaw);
  state.panTargetX += -right.x * dx * scale + fwd.x * dy * scale;
  state.panTargetZ += -right.z * dx * scale + fwd.z * dy * scale;
  clampPanTarget(state, limits);
}

/**
 * Keyboard / HUD pan. `right` and `forward` are in [-1, 1] (screen relative), `amount`
 * is meters of shift (already multiplied by dt for held keys).
 */
export function panByDirection(
  state: CameraRigState,
  right: number,
  forward: number,
  amount: number,
  limits: CameraLimits
): void {
  const r = cameraRight(state.yaw);
  const f = cameraForward(state.yaw);
  state.panTargetX += (r.x * right + f.x * forward) * amount;
  state.panTargetZ += (r.z * right + f.z * forward) * amount;
  clampPanTarget(state, limits);
}

export function resetPan(state: CameraRigState, instant = false): void {
  state.panTargetX = 0;
  state.panTargetZ = 0;
  if (instant) {
    state.panX = 0;
    state.panZ = 0;
  }
}

export function isPanned(state: CameraRigState, threshold = 0.25): boolean {
  return Math.hypot(state.panTargetX, state.panTargetZ) > threshold;
}

export function resetView(
  state: CameraRigState,
  view: { yaw: number; pitch: number; dist: number }
): void {
  state.yawTarget = view.yaw;
  state.pitchTarget = view.pitch;
  state.distTarget = view.dist;
  resetPan(state);
}

/** Frame-rate independent smoothing of every channel. */
export function stepCameraRig(state: CameraRigState, dt: number): void {
  const k = 1 - Math.exp(-12 * dt);
  state.yaw += (state.yawTarget - state.yaw) * k;
  state.pitch += (state.pitchTarget - state.pitch) * k;
  state.dist += (state.distTarget - state.dist) * k;
  const kp = 1 - Math.exp(-9 * dt);
  state.panX += (state.panTargetX - state.panX) * kp;
  state.panZ += (state.panTargetZ - state.panZ) * kp;
}

export interface CameraPose {
  focusX: number;
  focusZ: number;
  pos: [number, number, number];
  look: [number, number, number];
}

/**
 * Compute the camera pose around the player. With zero pan this reproduces the
 * original fixed third-person camera exactly.
 */
export function computeCameraPose(
  state: CameraRigState,
  playerX: number,
  playerZ: number,
  distOverride?: number
): CameraPose {
  const dist = distOverride ?? state.dist;
  const cosP = Math.cos(state.pitch);
  const sinP = Math.sin(state.pitch);
  const focusX = playerX + state.panX;
  const focusZ = playerZ + state.panZ;
  return {
    focusX,
    focusZ,
    pos: [
      focusX + Math.sin(state.yaw) * cosP * dist,
      1.35 + sinP * dist,
      focusZ + Math.cos(state.yaw) * cosP * dist,
    ],
    look: [focusX - Math.sin(state.yaw) * 0.75, 1.55, focusZ - Math.cos(state.yaw) * 0.75],
  };
}
