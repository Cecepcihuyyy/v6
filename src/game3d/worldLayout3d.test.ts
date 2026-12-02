import assert from 'node:assert/strict';
import test from 'node:test';
import { NPC_LIST } from '../data/characters.ts';
import { WORLD_RELICS } from '../shared/worldMapData.ts';
import { AMBIENT_NPCS_3D } from './ambientNpcs3d.ts';
import {
  buildInteriorColliders3d,
  ENTERABLE_INTERIORS_3D,
  getEnterablePortals3d,
  getInteriorByBuildingId,
} from './interiors3d.ts';
import {
  buildWorldColliders3d,
  resolveCircleAabbCollision,
  tileToWorld3d,
  world3dToTile,
  WORLD_BOUNDS_3D,
} from './worldLayout3d.ts';

test('tileToWorld3d and world3dToTile round-trip accurately', () => {
  const sample = tileToWorld3d(24, 19);
  assert.equal(sample.x, 0);
  assert.ok(Math.abs(sample.z - 2.2) < 0.01);

  const back = world3dToTile(sample.x, sample.z);
  assert.equal(back.tileX, 24);
  assert.equal(back.tileY, 19);
});

test('spawn, all NPCs, and all relics sit outside solid building colliders', () => {
  const colliders = buildWorldColliders3d();
  const spawn = tileToWorld3d(24, 19);
  const resolvedSpawn = resolveCircleAabbCollision(spawn.x, spawn.z, 0.55, colliders);
  assert.ok(Math.hypot(resolvedSpawn.x - spawn.x, resolvedSpawn.z - spawn.z) < 0.01);

  for (const npc of NPC_LIST) {
    const p = tileToWorld3d(npc.x, npc.y);
    const resolved = resolveCircleAabbCollision(p.x, p.z, 0.5, colliders);
    assert.ok(
      Math.hypot(resolved.x - p.x, resolved.z - p.z) < 0.05,
      `NPC ${npc.id} should not overlap building collider`
    );
  }

  for (const relic of WORLD_RELICS) {
    const p = tileToWorld3d(relic.x, relic.y);
    const resolved = resolveCircleAabbCollision(p.x, p.z, 0.4, colliders);
    assert.ok(
      Math.hypot(resolved.x - p.x, resolved.z - p.z) < 0.05,
      `Relic ${relic.id} should not overlap building collider`
    );
  }
});

test('resolveCircleAabbCollision pushes player outside building walls cleanly', () => {
  const colliders = buildWorldColliders3d();
  const hall = colliders.find((c) => c.id === 'istana_main_hall');
  assert.ok(hall);
  const cx = (hall.minX + hall.maxX) / 2;
  const cz = (hall.minZ + hall.maxZ) / 2;
  const out = resolveCircleAabbCollision(cx, cz, 0.55, colliders);
  assert.ok(
    out.x <= hall.minX - 0.5 ||
      out.x >= hall.maxX + 0.5 ||
      out.z <= hall.minZ - 0.5 ||
      out.z >= hall.maxZ + 0.5
  );
});

test('all 5 enterable building portals sit outside solid outdoor colliders', () => {
  const colliders = buildWorldColliders3d();
  const portals = getEnterablePortals3d();
  assert.equal(portals.length, ENTERABLE_INTERIORS_3D.length);
  assert.equal(portals.length, 5);

  for (const portal of portals) {
    const resolved = resolveCircleAabbCollision(portal.doorX, portal.doorZ, 0.45, colliders);
    assert.ok(
      Math.hypot(resolved.x - portal.doorX, resolved.z - portal.doorZ) < 0.05,
      `Door portal ${portal.buildingId} should stand clear of building collider`
    );
  }
});

test('all interior spawns, exits, and outdoor/indoor ambient NPC waypoints are collision-free', () => {
  const worldColliders = buildWorldColliders3d();

  for (const interior of ENTERABLE_INTERIORS_3D) {
    const { bounds, colliders } = buildInteriorColliders3d(interior);
    assert.ok(
      interior.spawnX > bounds.minX + 0.4 && interior.spawnX < bounds.maxX - 0.4,
      `Interior ${interior.buildingId} spawnX out of bounds`
    );
    assert.ok(
      interior.spawnZ > bounds.minZ + 0.4 && interior.spawnZ < bounds.maxZ - 0.4,
      `Interior ${interior.buildingId} spawnZ out of bounds`
    );
    const resolvedSpawn = resolveCircleAabbCollision(
      interior.spawnX,
      interior.spawnZ,
      0.48,
      colliders
    );
    assert.ok(
      Math.hypot(resolvedSpawn.x - interior.spawnX, resolvedSpawn.z - interior.spawnZ) < 0.05,
      `Interior ${interior.buildingId} spawn overlaps furniture`
    );
  }

  for (const npc of AMBIENT_NPCS_3D) {
    assert.ok(npc.waypoints.length >= 2, `Ambient NPC ${npc.id} needs >=2 waypoints`);
    if (npc.location === 'outdoor') {
      for (const wp of npc.waypoints) {
        assert.ok(
          wp.x >= WORLD_BOUNDS_3D.minX &&
            wp.x <= WORLD_BOUNDS_3D.maxX &&
            wp.z >= WORLD_BOUNDS_3D.minZ &&
            wp.z <= WORLD_BOUNDS_3D.maxZ,
          `Outdoor ambient NPC ${npc.id} waypoint out of world bounds`
        );
        const resolved = resolveCircleAabbCollision(wp.x, wp.z, 0.42, worldColliders);
        assert.ok(
          Math.hypot(resolved.x - wp.x, resolved.z - wp.z) < 0.05,
          `Outdoor ambient NPC ${npc.id} waypoint (${wp.x},${wp.z}) overlaps collider`
        );
      }
    } else {
      const interior = getInteriorByBuildingId(npc.location);
      assert.ok(interior, `Indoor NPC ${npc.id} references unknown building ${npc.location}`);
      const { bounds, colliders } = buildInteriorColliders3d(interior);
      for (const wp of npc.waypoints) {
        assert.ok(
          wp.x >= bounds.minX + 0.3 &&
            wp.x <= bounds.maxX - 0.3 &&
            wp.z >= bounds.minZ + 0.3 &&
            wp.z <= bounds.maxZ - 0.3,
          `Indoor NPC ${npc.id} waypoint (${wp.x},${wp.z}) outside room bounds`
        );
        const resolved = resolveCircleAabbCollision(wp.x, wp.z, 0.4, colliders);
        assert.ok(
          Math.hypot(resolved.x - wp.x, resolved.z - wp.z) < 0.05,
          `Indoor NPC ${npc.id} waypoint (${wp.x},${wp.z}) overlaps furniture`
        );
      }
    }
  }
});
