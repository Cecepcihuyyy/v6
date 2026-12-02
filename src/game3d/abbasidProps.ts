/**
 * Placement data for the OBJ models from "Abbasiyah 3D World Production Upgrade".
 * Pure data + collision helpers (no Three.js) so layout can be unit-tested.
 *
 * World units are meters. The existing procedural city (worldLayout3d.ts) is untouched; these
 * pieces are additional landmarks and street dressing placed in verified free space.
 */
import type { InstanceTransform } from './instancePlan';
import type { AabbCollider3D } from './worldLayout3d';

export type ModelKey =
  | 'Round_City_Gate'
  | 'Abbasid_Congregational_Mosque'
  | 'Minaret_Tiered'
  | 'Observatory'
  | 'Bimaristan_Hospital'
  | 'Palm_Tree'
  | 'Street_Lantern'
  | 'Camel_Pack_Animal'
  | 'Horse_LowPoly'
  | 'Merchant_Handcart'
  | 'Market_Ceramic_Jar'
  | 'Covered_Market_Stall';

export interface ModelDef {
  /** File name (without extension) in public/assets/abbasiyah/models/. Built by `npm run models:build`. */
  file: string;
}

/**
 * The .glb files are Y-up and grounded at y = 0 (the converter in tools/ bakes both), so no
 * per-model axis information is needed at runtime.
 */
export const MODEL_DEFS: Record<ModelKey, ModelDef> = {
  Round_City_Gate: { file: 'Round_City_Gate' },
  Abbasid_Congregational_Mosque: { file: 'Abbasid_Congregational_Mosque' },
  Minaret_Tiered: { file: 'Minaret_Tiered' },
  Observatory: { file: 'Observatory' },
  Bimaristan_Hospital: { file: 'Bimaristan_Hospital' },
  Palm_Tree: { file: 'Palm_Tree' },
  Street_Lantern: { file: 'Street_Lantern' },
  Camel_Pack_Animal: { file: 'Camel_Pack_Animal' },
  Horse_LowPoly: { file: 'Horse_LowPoly' },
  Merchant_Handcart: { file: 'Merchant_Handcart' },
  Market_Ceramic_Jar: { file: 'Market_Ceramic_Jar' },
  Covered_Market_Stall: { file: 'Covered_Market_Stall' },
};

/** Local-space footprint box (model units, before scale/rotation): center + half extents. */
export interface LocalBox {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

export interface PropPlacement {
  id: string;
  model: ModelKey;
  x: number;
  z: number;
  rotY: number;
  scale: number;
  /** Footprint boxes that block the player. Omit for purely decorative (non solid) props. */
  footprint?: LocalBox[];
  /** Emissive "lamp" parts glow at night (lanterns). */
  glowsAtNight?: boolean;
  /** Visible label for debugging / editor tooling. */
  district: 'kota_baghdad' | 'istana_khalifah' | 'baitul_hikmah' | 'pasar_baghdad' | 'pusat_pendidikan';
}

const LANTERN_FOOTPRINT: LocalBox[] = [{ cx: 0, cz: 0, hw: 0.16, hd: 0.16 }];
const PALM_FOOTPRINT: LocalBox[] = [{ cx: 0, cz: 0, hw: 0.2, hd: 0.2 }];

function lantern(
  id: string,
  x: number,
  z: number,
  district: PropPlacement['district'] = 'kota_baghdad'
): PropPlacement {
  return {
    id,
    model: 'Street_Lantern',
    x,
    z,
    rotY: 0,
    scale: 1.15,
    footprint: LANTERN_FOOTPRINT,
    glowsAtNight: true,
    district,
  };
}

function palm(id: string, x: number, z: number, scale = 1.3, rotY = 0): PropPlacement {
  return {
    id,
    model: 'Palm_Tree',
    x,
    z,
    rotY,
    scale,
    footprint: PALM_FOOTPRINT,
    district: 'kota_baghdad',
  };
}

export const ABBASID_PROPS: PropPlacement[] = [
  // ---- Landmarks -------------------------------------------------------
  {
    // Ceremonial south gate of the Round City; the passage is open, only the two towers block.
    id: 'gerbang_kota_selatan',
    model: 'Round_City_Gate',
    x: 0,
    z: 27.2,
    rotY: 0,
    scale: 1.5,
    footprint: [
      { cx: -2.0, cz: 0, hw: 0.65, hd: 1.0 },
      { cx: 2.0, cz: 0, hw: 0.65, hd: 1.0 },
    ],
    district: 'kota_baghdad',
  },
  {
    id: 'masjid_jami_abbasiyah',
    model: 'Abbasid_Congregational_Mosque',
    x: -27,
    z: 11,
    rotY: 0,
    scale: 1.0,
    footprint: [{ cx: 0, cz: 0, hw: 4.6, hd: 4.6 }],
    district: 'kota_baghdad',
  },
  {
    id: 'menara_masjid_jami',
    model: 'Minaret_Tiered',
    x: -21.0,
    z: 3.9,
    rotY: 0,
    scale: 2.6,
    footprint: [{ cx: 0, cz: 0, hw: 0.7, hd: 0.7 }],
    district: 'kota_baghdad',
  },
  {
    id: 'observatorium_baitul_hikmah',
    model: 'Observatory',
    x: 42,
    z: -13,
    rotY: -Math.PI / 2,
    scale: 1.0,
    footprint: [{ cx: 0, cz: 0, hw: 3.1, hd: 3.1 }],
    district: 'baitul_hikmah',
  },
  {
    id: 'bimaristan_baghdad',
    model: 'Bimaristan_Hospital',
    x: -24.2,
    z: -20.5,
    rotY: 0,
    scale: 1.0,
    footprint: [{ cx: 0, cz: 0, hw: 4.6, hd: 3.1 }],
    district: 'kota_baghdad',
  },

  // ---- Market dressing (Pasar Baghdad) ----------------------------------
  {
    id: 'unta_pasar_1',
    model: 'Camel_Pack_Animal',
    x: -38.0,
    z: -8.9,
    rotY: 0.3,
    scale: 1.1,
    footprint: [{ cx: 0, cz: 0, hw: 0.95, hd: 0.5 }],
    district: 'pasar_baghdad',
  },
  {
    id: 'unta_pasar_2',
    model: 'Camel_Pack_Animal',
    x: -35.5,
    z: -10.6,
    rotY: 0.5,
    scale: 1.0,
    footprint: [{ cx: 0, cz: 0, hw: 0.9, hd: 0.5 }],
    district: 'pasar_baghdad',
  },
  {
    id: 'gerobak_pedagang',
    model: 'Merchant_Handcart',
    x: -32.2,
    z: -13.6,
    rotY: -0.35,
    scale: 1.25,
    footprint: [{ cx: 0, cz: 0.15, hw: 1.0, hd: 0.7 }],
    district: 'pasar_baghdad',
  },
  {
    id: 'kuda_pasar',
    model: 'Horse_LowPoly',
    x: -31.6,
    z: 3.6,
    rotY: 2.3,
    scale: 1.1,
    footprint: [{ cx: -0.1, cz: 0, hw: 0.95, hd: 0.45 }],
    district: 'pasar_baghdad',
  },
  {
    id: 'kios_beratap',
    model: 'Covered_Market_Stall',
    x: -34.0,
    z: 9.8,
    rotY: Math.PI,
    scale: 1.2,
    footprint: [{ cx: 0, cz: 1.3, hw: 1.9, hd: 1.3 }],
    district: 'pasar_baghdad',
  },
  ...[
    ['guci_1', -41.3, -8.6],
    ['guci_2', -40.2, -8.6],
    ['guci_3', -40.75, -7.45],
    ['guci_4', -27.4, 5.1],
    ['guci_5', -26.4, 5.1],
  ].map(
    ([id, x, z]): PropPlacement => ({
      id: id as string,
      model: 'Market_Ceramic_Jar',
      x: x as number,
      z: z as number,
      rotY: 0.4,
      scale: 1.1,
      footprint: [{ cx: 0, cz: 0, hw: 0.32, hd: 0.32 }],
      district: 'pasar_baghdad',
    })
  ),

  // ---- Street lanterns (they glow at night) -----------------------------
  lantern('lentera_ns_w1', -5.1, -14),
  lantern('lentera_ns_e1', 5.1, -14),
  lantern('lentera_ns_w2', -5.1, -18.5, 'istana_khalifah'),
  lantern('lentera_ns_e2', 5.1, -18.5, 'istana_khalifah'),
  lantern('lentera_ns_w3', -5.1, 14),
  lantern('lentera_ns_e3', 5.1, 14),
  lantern('lentera_ew_n1', -14, -7.1),
  lantern('lentera_ew_n2', 14, -7.1),
  lantern('lentera_ew_n3', -22, -7.1),
  lantern('lentera_ew_n4', 22, -7.1),
  lantern('lentera_ew_s1', -14, 1.1),
  lantern('lentera_ew_s2', 14, 1.1),
  lantern('lentera_ew_s3', -22, 1.1),
  lantern('lentera_ew_s4', 22, 1.1),
  lantern('lentera_gerbang_w', -4.9, 24.4),
  lantern('lentera_gerbang_e', 4.9, 24.4),

  // ---- Palms around the new landmarks -----------------------------------
  palm('kurma_masjid_1', -33.4, 17.3),
  palm('kurma_masjid_2', -21.2, 17.4, 1.15, 0.8),
  palm('kurma_observatorium_1', 45.6, -9.2, 1.25),
  palm('kurma_observatorium_2', 38.6, -17.6, 1.1, 1.4),
  palm('kurma_gerbang_w', -6.6, 24.8, 1.3),
  palm('kurma_gerbang_e', 6.6, 24.8, 1.2, 2.0),
  palm('kurma_bimaristan_1', -29.4, -14.6, 1.15),
  palm('kurma_bimaristan_2', -19.0, -24.4, 1.25, 1.1),
];

/**
 * Convert placements into world AABB colliders. Rotation is applied to each footprint box and the
 * result is the tight axis-aligned bound of the rotated rectangle (exact for quarter turns).
 */
export function buildPropColliders(props: PropPlacement[] = ABBASID_PROPS): AabbCollider3D[] {
  const out: AabbCollider3D[] = [];
  for (const p of props) {
    if (!p.footprint) continue;
    const sin = Math.sin(p.rotY);
    const cos = Math.cos(p.rotY);
    p.footprint.forEach((box, i) => {
      // Three.js rotation.y: local (x, z) -> world (x cos + z sin, -x sin + z cos)
      const lx = box.cx * p.scale;
      const lz = box.cz * p.scale;
      const wx = p.x + lx * cos + lz * sin;
      const wz = p.z - lx * sin + lz * cos;
      const hw = box.hw * p.scale;
      const hd = box.hd * p.scale;
      const halfX = Math.abs(cos) * hw + Math.abs(sin) * hd;
      const halfZ = Math.abs(sin) * hw + Math.abs(cos) * hd;
      out.push({
        id: `${p.id}#${i}`,
        minX: wx - halfX,
        maxX: wx + halfX,
        minZ: wz - halfZ,
        maxZ: wz + halfZ,
      });
    });
  }
  return out;
}

export function getModelUrl(key: ModelKey, baseUrl = '/'): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}assets/abbasiyah/models/${MODEL_DEFS[key].file}.glb`;
}

/** Every placement of one model; the renderer draws them with a single InstancedMesh per material. */
export interface PropBatchPlan {
  model: ModelKey;
  placements: PropPlacement[];
  transforms: InstanceTransform[];
  /** True when at least one placement of this model glows at night (lanterns). */
  glowsAtNight: boolean;
}

/** Group placements by model (insertion order = first appearance). Pure, unit-tested. */
export function planPropBatches(placements: PropPlacement[] = ABBASID_PROPS): PropBatchPlan[] {
  const byModel = new Map<ModelKey, PropBatchPlan>();
  for (const p of placements) {
    let plan = byModel.get(p.model);
    if (!plan) {
      plan = { model: p.model, placements: [], transforms: [], glowsAtNight: false };
      byModel.set(p.model, plan);
    }
    plan.placements.push(p);
    plan.transforms.push({ x: p.x, y: 0, z: p.z, rotY: p.rotY, scale: p.scale });
    if (p.glowsAtNight) plan.glowsAtNight = true;
  }
  return Array.from(byModel.values());
}
