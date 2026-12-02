/** Small Three.js-free math helpers shared by the core modules. */

export function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Wrap an angle difference into (-PI, PI]. */
export function wrapAngle(a: number): number {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Shortest-path interpolation between two yaw angles. */
export function lerpAngle(from: number, to: number, k: number): number {
  return from + wrapAngle(to - from) * k;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function clampToRoomBounds(
  x: number,
  z: number,
  radius: number,
  bounds: RoomBounds
): { x: number; z: number } {
  return {
    x: clampVal(x, bounds.minX + radius, bounds.maxX - radius),
    z: clampVal(z, bounds.minZ + radius, bounds.maxZ - radius),
  };
}
