import assert from 'node:assert/strict';
import test from 'node:test';
import { ABBASID_PROPS, buildPropColliders, planPropBatches } from './abbasidProps.ts';
import { composeYawMatrix } from './instancePlan.ts';
import {
  planBuildingBatches,
  tileToWorld3d,
  WORLD_BUILDINGS_3D,
  type BuildingSpec3D,
} from './worldLayout3d.ts';

/** Apply a column-major 4x4 matrix to a point. */
function apply(m: number[], x: number, y: number, z: number): [number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

test('composeYawMatrix follows Three.js rotation.y + uniform scale + translation', () => {
  const m = composeYawMatrix({ x: 3, y: 0, z: -4, rotY: Math.PI / 2, scale: 2 });
  // Local +X rotated by +90deg about Y points to world -Z; scaled by 2 and moved by (3,0,-4).
  const [x, y, z] = apply(m, 1, 0, 0);
  assert.ok(Math.abs(x - 3) < 1e-9 && Math.abs(y) < 1e-9 && Math.abs(z - (-4 - 2)) < 1e-9);
  const up = apply(m, 0, 1, 0);
  assert.ok(Math.abs(up[1] - 2) < 1e-9);
});

test('instance matrix agrees with the collider maths used for the same placement', () => {
  // buildPropColliders: local (x, z) -> world (px + x cos + z sin, pz - x sin + z cos)
  const p = { x: 5, z: 7, rotY: 0.7, scale: 1.3 };
  const m = composeYawMatrix({ ...p, y: 0 });
  const [wx, , wz] = apply(m, 1.1, 0, 0.4);
  const lx = 1.1 * p.scale;
  const lz = 0.4 * p.scale;
  assert.ok(Math.abs(wx - (p.x + lx * Math.cos(p.rotY) + lz * Math.sin(p.rotY))) < 1e-9);
  assert.ok(Math.abs(wz - (p.z - lx * Math.sin(p.rotY) + lz * Math.cos(p.rotY))) < 1e-9);
});

test('prop batches: every placement appears once, grouped per model', () => {
  const plan = planPropBatches();
  const total = plan.reduce((n, b) => n + b.placements.length, 0);
  assert.equal(total, ABBASID_PROPS.length);
  assert.equal(new Set(plan.map((b) => b.model)).size, plan.length);
  for (const b of plan) {
    assert.equal(b.placements.length, b.transforms.length);
    b.placements.forEach((pl, i) => {
      assert.equal(b.transforms[i].x, pl.x);
      assert.equal(b.transforms[i].z, pl.z);
      assert.equal(b.transforms[i].scale, pl.scale);
    });
  }
  // Repeated props are what instancing is for.
  const lanterns = plan.find((b) => b.model === 'Street_Lantern')!;
  const palms = plan.find((b) => b.model === 'Palm_Tree')!;
  assert.ok(lanterns.placements.length >= 10 && lanterns.glowsAtNight);
  assert.ok(palms.placements.length >= 6 && !palms.glowsAtNight);
  // Fewer batches than placements = fewer draw-call groups.
  assert.ok(plan.length < ABBASID_PROPS.length / 2);
  // Footprints (collision) are untouched by batching.
  assert.ok(buildPropColliders().length > 0);
});

test('building batches: one template per distinct style/size, all buildings placed exactly once', () => {
  const plan = planBuildingBatches();
  const ids = plan.flatMap((b) => b.ids);
  assert.equal(ids.length, WORLD_BUILDINGS_3D.length);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(plan.length < WORLD_BUILDINGS_3D.length, 'identical buildings must share a template');

  const byId = new Map(WORLD_BUILDINGS_3D.map((b) => [b.id, b]));
  for (const batch of plan) {
    assert.equal(batch.ids.length, batch.instances.length);
    // The template sits at the origin, unrotated: the instance transform carries the placement.
    assert.deepEqual(tileToWorld3d(batch.template.tileX, batch.template.tileY), { x: 0, z: 0 });
    assert.equal(batch.template.rotationY, 0);
    batch.ids.forEach((id, i) => {
      const spec = byId.get(id) as BuildingSpec3D;
      assert.equal(spec.style, batch.template.style);
      assert.equal(spec.width, batch.template.width);
      assert.equal(spec.depth, batch.template.depth);
      assert.equal(spec.height, batch.template.height);
      const pos = tileToWorld3d(spec.tileX, spec.tileY);
      assert.equal(batch.instances[i].x, pos.x);
      assert.equal(batch.instances[i].z, pos.z);
      assert.equal(batch.instances[i].rotY, spec.rotationY ?? 0);
    });
  }
  // The four identical market stalls share one batch.
  const stalls = plan.find((b) => b.template.style === 'market_stall');
  assert.equal(stalls?.instances.length, 4);
});
