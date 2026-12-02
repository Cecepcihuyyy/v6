import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDronePose,
  createDroneRig,
  DEFAULT_DRONE_LIMITS,
  forwardVector,
  lookByPixels,
  orbitFollowByPixels,
  panOverview,
  setFollowTarget,
  stepFreeFly,
  yawPitchFromDirection,
  zoomFollow,
  zoomOverview,
} from './droneRig.ts';

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

test('W flies toward -Z at yaw 0 and D strafes toward +X', () => {
  const rig = createDroneRig({ x: 0, y: 20, z: 0, yaw: 0 });
  for (let i = 0; i < 60; i += 1) stepFreeFly(rig, { forward: 1, right: 0, up: 0 }, 1 / 60);
  assert.ok(rig.z < -5);
  assert.ok(near(rig.x, 0));
  const rig2 = createDroneRig({ x: 0, y: 20, z: 0, yaw: 0 });
  for (let i = 0; i < 60; i += 1) stepFreeFly(rig2, { forward: 0, right: 1, up: 0 }, 1 / 60);
  assert.ok(rig2.x > 5);
});

test('Space climbs and Shift descends, clamped to altitude limits', () => {
  const rig = createDroneRig({ y: 20 });
  for (let i = 0; i < 600; i += 1) stepFreeFly(rig, { forward: 0, right: 0, up: 1 }, 1 / 60);
  assert.equal(rig.y, DEFAULT_DRONE_LIMITS.maxY);
  for (let i = 0; i < 1200; i += 1) stepFreeFly(rig, { forward: 0, right: 0, up: -1 }, 1 / 60);
  assert.equal(rig.y, DEFAULT_DRONE_LIMITS.minY);
});

test('diagonal input is not faster than straight input', () => {
  const a = createDroneRig({ x: 0, z: 0 });
  const b = createDroneRig({ x: 0, z: 0 });
  for (let i = 0; i < 120; i += 1) {
    stepFreeFly(a, { forward: 1, right: 0, up: 0 }, 1 / 60);
    stepFreeFly(b, { forward: 1, right: 1, up: 0 }, 1 / 60);
  }
  assert.ok(Math.hypot(b.x, b.z) <= Math.hypot(a.x, a.z) + 1e-6);
});

test('boost is faster; position stays inside world bounds', () => {
  const slow = createDroneRig({ x: 0, z: 0 });
  const fast = createDroneRig({ x: 0, z: 0 });
  for (let i = 0; i < 30; i += 1) {
    stepFreeFly(slow, { forward: 1, right: 0, up: 0 }, 1 / 60);
    stepFreeFly(fast, { forward: 1, right: 0, up: 0, boost: true }, 1 / 60);
  }
  assert.ok(Math.abs(fast.z) > Math.abs(slow.z));
  for (let i = 0; i < 6000; i += 1) stepFreeFly(fast, { forward: 1, right: 0, up: 0, boost: true }, 1 / 60);
  assert.ok(fast.z >= DEFAULT_DRONE_LIMITS.bounds.minZ);
});

test('look clamps pitch', () => {
  const rig = createDroneRig();
  lookByPixels(rig, 0, -100000);
  assert.ok(rig.pitch <= 1.2 + 1e-9);
  lookByPixels(rig, 0, 100000);
  assert.ok(rig.pitch >= -1.5 - 1e-9);
});

test('yawPitchFromDirection inverts forwardVector', () => {
  const f = forwardVector(0.7, -0.4);
  const r = yawPitchFromDirection(f[0], f[1], f[2]);
  assert.ok(near(r.yaw, 0.7));
  assert.ok(near(r.pitch, -0.4));
});

test('follow pose orbits at the configured distance and looks at the target', () => {
  const rig = createDroneRig({ mode: 'follow', followDist: 10, followYaw: 0, followPitch: 0 });
  setFollowTarget(rig, 4, 0, 6);
  const p = computeDronePose(rig);
  assert.ok(near(p.look[0], 4) && near(p.look[2], 6));
  const d = Math.hypot(p.pos[0] - p.look[0], p.pos[1] - p.look[1], p.pos[2] - p.look[2]);
  assert.ok(near(d, 10));
  orbitFollowByPixels(rig, 100000, 100000);
  assert.ok(rig.followPitch <= 1.38 + 1e-9);
  zoomFollow(rig, 1000);
  assert.equal(rig.followDist, DEFAULT_DRONE_LIMITS.maxFollowDist);
  zoomFollow(rig, -1000);
  assert.equal(rig.followDist, DEFAULT_DRONE_LIMITS.minFollowDist);
});

test('overview looks straight down at the pan centre, pan is clamped, zoom is bounded', () => {
  const rig = createDroneRig({ mode: 'overview', overviewX: 10, overviewZ: -5, overviewHeight: 80 });
  const p = computeDronePose(rig);
  assert.ok(near(p.look[0], 10) && near(p.look[1], 0) && near(p.look[2], -5));
  assert.equal(p.pos[1], 80);
  // Never exactly vertical (lookAt singularity).
  assert.ok(Math.hypot(p.pos[0] - 10, p.pos[2] + 5) > 0.1);

  panOverview(rig, 1, 0, 100000);
  assert.equal(rig.overviewX, DEFAULT_DRONE_LIMITS.bounds.maxX);
  zoomOverview(rig, 100000);
  assert.equal(rig.overviewHeight, DEFAULT_DRONE_LIMITS.maxOverviewHeight);
  zoomOverview(rig, -100000);
  assert.equal(rig.overviewHeight, DEFAULT_DRONE_LIMITS.minOverviewHeight);
});
