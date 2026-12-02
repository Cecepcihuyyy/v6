import assert from 'node:assert/strict';
import test from 'node:test';
import { NPC_LIST } from '../data/characters.ts';
import { WORLD_RELICS } from '../shared/worldMapData.ts';
import { AMBIENT_NPCS_3D } from './ambientNpcs3d.ts';
import { ABBASID_PROPS, buildPropColliders } from './abbasidProps.ts';
import { getEnterablePortals3d } from './interiors3d.ts';
import {
  buildWorldColliders3d,
  resolveCircleAabbCollision,
  tileToWorld3d,
  WORLD_BOUNDS_3D,
} from './worldLayout3d.ts';

test('prop ids are unique and every prop lies inside the world bounds', () => {
  const ids = new Set<string>();
  for (const p of ABBASID_PROPS) {
    assert.ok(!ids.has(p.id), `duplicate prop id ${p.id}`);
    ids.add(p.id);
    assert.ok(p.x > WORLD_BOUNDS_3D.minX + 1 && p.x < WORLD_BOUNDS_3D.maxX - 1, `${p.id} x in bounds`);
    assert.ok(p.z > WORLD_BOUNDS_3D.minZ + 1 && p.z < WORLD_BOUNDS_3D.maxZ - 1, `${p.id} z in bounds`);
  }
});

test('new prop colliders never overlap existing buildings or each other', () => {
  const world = buildWorldColliders3d();
  const props = buildPropColliders();
  const overlap = (a: (typeof world)[number], b: (typeof world)[number]) =>
    a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
  for (const pc of props) {
    for (const wc of world) {
      assert.ok(!overlap(pc, wc), `${pc.id} overlaps world collider ${wc.id}`);
    }
  }
  for (let i = 0; i < props.length; i += 1) {
    for (let j = i + 1; j < props.length; j += 1) {
      assert.ok(!overlap(props[i], props[j]), `${props[i].id} overlaps ${props[j].id}`);
    }
  }
});

test('spawn, quest NPCs, relics and door portals stay reachable and unobstructed', () => {
  const colliders = [...buildWorldColliders3d(), ...buildPropColliders()];

  const points: Array<{ label: string; x: number; z: number; r: number }> = [];
  const spawn = tileToWorld3d(24, 19);
  points.push({ label: 'spawn', ...spawn, r: 0.55 });
  for (const npc of NPC_LIST) {
    points.push({ label: `npc ${npc.id}`, ...tileToWorld3d(npc.x, npc.y), r: 0.5 });
  }
  for (const relic of WORLD_RELICS) {
    points.push({ label: `relic ${relic.id}`, ...tileToWorld3d(relic.x, relic.y), r: 0.4 });
  }
  for (const portal of getEnterablePortals3d()) {
    points.push({ label: `door ${portal.buildingId}`, x: portal.doorX, z: portal.doorZ, r: 0.5 });
  }
  for (const pt of points) {
    const res = resolveCircleAabbCollision(pt.x, pt.z, pt.r, colliders);
    assert.ok(
      Math.hypot(res.x - pt.x, res.z - pt.z) < 0.05,
      `${pt.label} is blocked by a new prop`
    );
  }

  // Flood fill on a 0.5 m grid with a 0.5 m radius body: everything must connect to the spawn.
  const cell = 0.5;
  const w = Math.round((WORLD_BOUNDS_3D.maxX - WORLD_BOUNDS_3D.minX) / cell) + 1;
  const h = Math.round((WORLD_BOUNDS_3D.maxZ - WORLD_BOUNDS_3D.minZ) / cell) + 1;
  const free = new Uint8Array(w * h);
  for (let iz = 0; iz < h; iz += 1) {
    for (let ix = 0; ix < w; ix += 1) {
      const x = WORLD_BOUNDS_3D.minX + ix * cell;
      const z = WORLD_BOUNDS_3D.minZ + iz * cell;
      const r = resolveCircleAabbCollision(x, z, 0.5, colliders);
      free[iz * w + ix] = Math.hypot(r.x - x, r.z - z) < 0.02 ? 1 : 0;
    }
  }
  const toCell = (x: number, z: number) => ({
    ix: Math.round((x - WORLD_BOUNDS_3D.minX) / cell),
    iz: Math.round((z - WORLD_BOUNDS_3D.minZ) / cell),
  });
  const start = toCell(spawn.x, spawn.z);
  const seen = new Uint8Array(w * h);
  const stack = [start.iz * w + start.ix];
  seen[stack[0]] = 1;
  while (stack.length) {
    const cur = stack.pop() as number;
    const cx = cur % w;
    const cz = Math.floor(cur / w);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const ni = nz * w + nx;
      if (seen[ni] || !free[ni]) continue;
      seen[ni] = 1;
      stack.push(ni);
    }
  }
  for (const pt of points) {
    const c = toCell(pt.x, pt.z);
    // Look in a small neighbourhood because a target can sit between grid cells.
    let reachable = false;
    for (let dz = -1; dz <= 1 && !reachable; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const ix = c.ix + dx;
        const iz = c.iz + dz;
        if (ix >= 0 && iz >= 0 && ix < w && iz < h && seen[iz * w + ix]) reachable = true;
      }
    }
    assert.ok(reachable, `${pt.label} must stay reachable from the spawn`);
  }
});

test('outdoor ambient NPC patrol routes are not blocked by the new props', () => {
  const props = buildPropColliders();
  for (const npc of AMBIENT_NPCS_3D) {
    if (npc.location !== 'outdoor') continue;
    for (let i = 0; i < npc.waypoints.length - 1; i += 1) {
      const a = npc.waypoints[i];
      const b = npc.waypoints[i + 1];
      for (let k = 0; k <= 40; k += 1) {
        const x = a.x + ((b.x - a.x) * k) / 40;
        const z = a.z + ((b.z - a.z) * k) / 40;
        const res = resolveCircleAabbCollision(x, z, 0.35, props);
        assert.ok(
          Math.hypot(res.x - x, res.z - z) < 0.02,
          `patrol of ${npc.id} crosses a new prop near (${x.toFixed(1)}, ${z.toFixed(1)})`
        );
      }
    }
  }
});
