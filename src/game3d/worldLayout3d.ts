import type { DistrictId } from '../types/game';
import type { InstanceTransform } from './instancePlan';

export const WORLD_TILE_SCALE = 2.2;
export const WORLD_CENTER_TILE_X = 24;
export const WORLD_CENTER_TILE_Y = 18;

export const WORLD_BOUNDS_3D = {
  minX: -48,
  maxX: 48,
  minZ: -38,
  maxZ: 38,
};

export interface AabbCollider3D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingSpec3D {
  id: string;
  style:
    | 'medieval_cottage'
    | 'medieval_tall'
    | 'medieval_lshape'
    | 'palace_hall'
    | 'baitul_hikmah'
    | 'madrasah_hall'
    | 'market_stall';
  tileX: number;
  tileY: number;
  width: number;
  depth: number;
  height: number;
  rotationY?: number;
  district: DistrictId;
  solid?: boolean;
}

export const COURTYARD_FOUNTAINS_3D: Array<{ id: string; x: number; z: number; radius: number }> = [
  { id: 'fountain_west', x: -7.8, z: 4.4, radius: 1.75 },
  { id: 'fountain_east', x: 7.8, z: 4.4, radius: 1.75 },
];

export function tileToWorld3d(tileX: number, tileY: number): { x: number; z: number } {
  return {
    x: Number(((tileX - WORLD_CENTER_TILE_X) * WORLD_TILE_SCALE).toFixed(3)),
    z: Number(((tileY - WORLD_CENTER_TILE_Y) * WORLD_TILE_SCALE).toFixed(3)),
  };
}

export function world3dToTile(x: number, z: number): { tileX: number; tileY: number } {
  const tileX = Math.max(
    1,
    Math.min(46, Math.round(x / WORLD_TILE_SCALE + WORLD_CENTER_TILE_X))
  );
  const tileY = Math.max(
    1,
    Math.min(34, Math.round(z / WORLD_TILE_SCALE + WORLD_CENTER_TILE_Y))
  );
  return { tileX, tileY };
}

/**
 * Carefully laid out 3D low-poly buildings & landmarks matching the 48x36 Baghdad district map.
 * All avenues, spawns, NPC spots, and relics remain completely unobstructed.
 */
export const WORLD_BUILDINGS_3D: BuildingSpec3D[] = [
  // Istana Khalifah (North Center: around tile x=15..32, y=2..6)
  {
    id: 'istana_main_hall',
    style: 'palace_hall',
    tileX: 24,
    tileY: 3.5,
    width: 14,
    depth: 5.5,
    height: 7.8,
    district: 'istana_khalifah',
  },
  {
    id: 'istana_west_wing',
    style: 'medieval_tall',
    tileX: 15.5,
    tileY: 5.5,
    width: 5.4,
    depth: 5.4,
    height: 6.4,
    rotationY: Math.PI / 2,
    district: 'istana_khalifah',
  },
  {
    id: 'istana_east_wing',
    style: 'medieval_tall',
    tileX: 32.5,
    tileY: 5.5,
    width: 5.4,
    depth: 5.4,
    height: 6.4,
    rotationY: -Math.PI / 2,
    district: 'istana_khalifah',
  },

  // Baitul Hikmah (East: around tile x=34..45, y=8..23)
  {
    id: 'baitul_hikmah_hall',
    style: 'baitul_hikmah',
    tileX: 39.5,
    tileY: 8.2,
    width: 12.5,
    depth: 5.2,
    height: 7.2,
    district: 'baitul_hikmah',
  },
  {
    id: 'baitul_hikmah_east_archive',
    style: 'medieval_lshape',
    tileX: 45.2,
    tileY: 16.5,
    width: 5.2,
    depth: 8.0,
    height: 5.4,
    rotationY: -Math.PI / 2,
    district: 'baitul_hikmah',
  },

  // Pasar Baghdad (West: around tile x=3..14, y=10..23)
  {
    id: 'pasar_north_inn',
    style: 'medieval_lshape',
    tileX: 8.5,
    tileY: 9.5,
    width: 8.0,
    depth: 5.0,
    height: 5.0,
    district: 'pasar_baghdad',
  },
  {
    id: 'pasar_stall_nw',
    style: 'market_stall',
    tileX: 5.5,
    tileY: 13.0,
    width: 3.4,
    depth: 2.4,
    height: 2.8,
    district: 'pasar_baghdad',
  },
  {
    id: 'pasar_stall_ne',
    style: 'market_stall',
    tileX: 11.2,
    tileY: 13.0,
    width: 3.4,
    depth: 2.4,
    height: 2.8,
    district: 'pasar_baghdad',
  },
  {
    id: 'pasar_stall_sw',
    style: 'market_stall',
    tileX: 5.5,
    tileY: 19.2,
    width: 3.4,
    depth: 2.4,
    height: 2.8,
    district: 'pasar_baghdad',
  },
  {
    id: 'pasar_stall_se',
    style: 'market_stall',
    tileX: 11.2,
    tileY: 19.2,
    width: 3.4,
    depth: 2.4,
    height: 2.8,
    district: 'pasar_baghdad',
  },

  // Pusat Pendidikan & Balai Arsip (South-East: around tile x=30..44, y=24..32)
  {
    id: 'madrasah_main',
    style: 'madrasah_hall',
    tileX: 37.0,
    tileY: 31.8,
    width: 11.5,
    depth: 4.8,
    height: 5.8,
    rotationY: Math.PI,
    district: 'pusat_pendidikan',
  },
  {
    id: 'madrasah_dorm_west',
    style: 'medieval_cottage',
    tileX: 29.8,
    tileY: 30.2,
    width: 4.8,
    depth: 4.2,
    height: 4.4,
    rotationY: Math.PI / 4,
    district: 'pusat_pendidikan',
  },

  // Kota Baghdad Framing Low-Poly Houses (matching Medieval Houses 3D Low Poly Pack)
  {
    id: 'baghdad_house_sw',
    style: 'medieval_cottage',
    tileX: 16.0,
    tileY: 23.2,
    width: 5.2,
    depth: 4.4,
    height: 4.6,
    rotationY: Math.PI / 6,
    district: 'kota_baghdad',
  },
  {
    id: 'baghdad_house_se',
    style: 'medieval_tall',
    tileX: 29.0,
    tileY: 24.8,
    width: 4.4,
    depth: 4.4,
    height: 5.4,
    rotationY: -Math.PI / 5,
    district: 'kota_baghdad',
  },
  {
    id: 'baghdad_house_nw',
    style: 'medieval_cottage',
    tileX: 16.5,
    tileY: 11.5,
    width: 4.6,
    depth: 4.0,
    height: 4.3,
    rotationY: Math.PI / 4,
    district: 'kota_baghdad',
  },
  {
    id: 'baghdad_house_ne',
    style: 'medieval_lshape',
    tileX: 30.2,
    tileY: 11.2,
    width: 5.0,
    depth: 4.4,
    height: 4.8,
    rotationY: -Math.PI / 4,
    district: 'kota_baghdad',
  },
  {
    id: 'baghdad_south_gatehouse',
    style: 'medieval_tall',
    tileX: 20.5,
    tileY: 31.8,
    width: 4.6,
    depth: 4.4,
    height: 5.6,
    district: 'kota_baghdad',
  },
];

export function buildWorldColliders3d(): AabbCollider3D[] {
  const colliders: AabbCollider3D[] = WORLD_BUILDINGS_3D.filter(
    (b) => b.solid !== false
  ).map((b) => {
    const pos = tileToWorld3d(b.tileX, b.tileY);
    const rot = Math.abs(Math.sin(b.rotationY ?? 0));
    const halfW = (b.width * (1 - rot * 0.25) + b.depth * (rot * 0.25)) * 0.5;
    const halfD = (b.depth * (1 - rot * 0.25) + b.width * (rot * 0.25)) * 0.5;
    return {
      id: b.id,
      minX: pos.x - halfW,
      maxX: pos.x + halfW,
      minZ: pos.z - halfD,
      maxZ: pos.z + halfD,
    };
  });

  // Courtyard Fountains
  for (const f of COURTYARD_FOUNTAINS_3D) {
    colliders.push({
      id: f.id,
      minX: f.x - f.radius,
      maxX: f.x + f.radius,
      minZ: f.z - f.radius,
      maxZ: f.z + f.radius,
    });
  }

  // Tigris river banks (excluding bridge x around tile 7..10)
  const riverLeft = tileToWorld3d(1, 27);
  const bridgeLeft = tileToWorld3d(6.8, 30.5);
  colliders.push({
    id: 'tigris_west',
    minX: riverLeft.x - 3,
    maxX: bridgeLeft.x,
    minZ: riverLeft.z - 1,
    maxZ: bridgeLeft.z + 1,
  });

  const bridgeRight = tileToWorld3d(10.2, 27);
  const riverRight = tileToWorld3d(17, 30.5);
  colliders.push({
    id: 'tigris_east',
    minX: bridgeRight.x,
    maxX: riverRight.x,
    minZ: bridgeRight.z - 1,
    maxZ: bridgeRight.z + 1,
  });

  return colliders;
}

export function resolveCircleAabbCollision(
  x: number,
  z: number,
  radius: number,
  colliders: AabbCollider3D[],
  bounds = WORLD_BOUNDS_3D
): { x: number; z: number } {
  let nx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
  let nz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));

  for (const box of colliders) {
    const closestX = Math.max(box.minX, Math.min(nx, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(nz, box.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        nx += (dx / dist) * overlap;
        nz += (dz / dist) * overlap;
      } else {
        const penLeft = Math.abs(nx - box.minX);
        const penRight = Math.abs(box.maxX - nx);
        const penTop = Math.abs(nz - box.minZ);
        const penBottom = Math.abs(box.maxZ - nz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) nx = box.minX - radius;
        else if (minPen === penRight) nx = box.maxX + radius;
        else if (minPen === penTop) nz = box.minZ - radius;
        else nz = box.maxZ + radius;
      }
    }
  }

  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, nx)),
    z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, nz)),
  };
}

/**
 * Buildings that share the same geometry (style + size) are drawn together: the building is built
 * once as a template at the origin and every placement becomes one instance of it.
 */
export interface BuildingBatch3D {
  /** Stable key: `style|width|depth|height|solid`. */
  key: string;
  /** Spec used to build the template (origin, no rotation). */
  template: BuildingSpec3D;
  solid: boolean;
  /** Ids of the placed buildings, same order as `instances`. */
  ids: string[];
  instances: InstanceTransform[];
}

export function planBuildingBatches(specs: BuildingSpec3D[] = WORLD_BUILDINGS_3D): BuildingBatch3D[] {
  const batches = new Map<string, BuildingBatch3D>();
  for (const spec of specs) {
    const solid = spec.solid !== false;
    const key = [spec.style, spec.width, spec.depth, spec.height, solid].join('|');
    let batch = batches.get(key);
    if (!batch) {
      batch = {
        key,
        template: {
          ...spec,
          id: key,
          tileX: WORLD_CENTER_TILE_X,
          tileY: WORLD_CENTER_TILE_Y,
          rotationY: 0,
        },
        solid,
        ids: [],
        instances: [],
      };
      batches.set(key, batch);
    }
    const pos = tileToWorld3d(spec.tileX, spec.tileY);
    batch.ids.push(spec.id);
    batch.instances.push({ x: pos.x, y: 0, z: pos.z, rotY: spec.rotationY ?? 0, scale: 1 });
  }
  return Array.from(batches.values());
}
