/**
 * The OBJ pack mixes Blender exports (Z-up) and Y-up meshes. Models the game already placed keep
 * their verified axis; the others are detected from their raw bounding box:
 * a Z-up building/prop is centred on Y (symmetric footprint) and rises from z ~ 0.
 */
import type { UpAxis } from './objParser.ts';

export interface RawBounds {
  min: [number, number, number];
  max: [number, number, number];
}

/** Axis verified by hand when these models were first placed in the world. */
export const KNOWN_UP_AXIS: Record<string, UpAxis> = {
  Round_City_Gate: 'z',
  Abbasid_Congregational_Mosque: 'y',
  Minaret_Tiered: 'y',
  Observatory: 'z',
  Bimaristan_Hospital: 'z',
  Palm_Tree: 'z',
  Street_Lantern: 'y',
  Camel_Pack_Animal: 'y',
  Horse_LowPoly: 'y',
  Merchant_Handcart: 'y',
  Market_Ceramic_Jar: 'y',
  Covered_Market_Stall: 'z',
};

/** Heuristic for models without a verified axis. `raw` must come from parseObj(..., 'y'). */
export function detectUpAxis(raw: RawBounds): UpAxis {
  const yExtent = raw.max[1] - raw.min[1];
  const ySymmetric = Math.abs(raw.min[1] + raw.max[1]) <= 0.2 * yExtent;
  const zStartsAtGround = raw.min[2] >= -0.6;
  return ySymmetric && zStartsAtGround && yExtent > 0 ? 'z' : 'y';
}

export function resolveUpAxis(name: string, raw: RawBounds): UpAxis {
  return KNOWN_UP_AXIS[name] ?? detectUpAxis(raw);
}
