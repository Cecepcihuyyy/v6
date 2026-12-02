/**
 * Three.js-free helpers for GPU instancing. Keeping the maths and the grouping logic here lets
 * `npm test` verify them without a WebGL context.
 */

/** Where one copy of a model / building sits in the world. */
export interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  /** Rotation about the Y axis (radians), same convention as `Object3D.rotation.y`. */
  rotY: number;
  /** Uniform scale. */
  scale: number;
}

/**
 * Column-major 4x4 matrix `T * Ry * S` (what `Matrix4.compose` gives for a yaw + uniform scale),
 * ready for `Matrix4.fromArray()`.
 */
export function composeYawMatrix(t: InstanceTransform): number[] {
  const c = Math.cos(t.rotY) * t.scale;
  const s = Math.sin(t.rotY) * t.scale;
  return [
    c, 0, -s, 0, // column 0: local +X
    0, t.scale, 0, 0, // column 1: local +Y
    s, 0, c, 0, // column 2: local +Z
    t.x, t.y, t.z, 1, // column 3: translation
  ];
}
