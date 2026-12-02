import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cameraForward,
  cameraRight,
  computeCameraPose,
  createCameraRig,
  INDOOR_LIMITS,
  isPanned,
  OUTDOOR_LIMITS,
  orbitByPixels,
  panByDirection,
  panByPixels,
  resetPan,
  resetView,
  stepCameraRig,
  zoomBy,
} from './cameraRig.ts';

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

test('with zero pan the pose equals the original fixed third-person camera', () => {
  const rig = createCameraRig({ yaw: 0.3, pitch: 0.4, dist: 9 });
  const pose = computeCameraPose(rig, 10, -4);
  assert.ok(near(pose.pos[0], 10 + Math.sin(0.3) * Math.cos(0.4) * 9));
  assert.ok(near(pose.pos[1], 1.35 + Math.sin(0.4) * 9));
  assert.ok(near(pose.pos[2], -4 + Math.cos(0.3) * Math.cos(0.4) * 9));
  assert.ok(near(pose.look[0], 10 - Math.sin(0.3) * 0.75));
  assert.ok(near(pose.look[1], 1.55));
});

test('camera right and forward are orthogonal unit vectors', () => {
  for (const yaw of [0, 0.7, -1.3, 3.1]) {
    const r = cameraRight(yaw);
    const f = cameraForward(yaw);
    assert.ok(near(Math.hypot(r.x, r.z), 1));
    assert.ok(near(Math.hypot(f.x, f.z), 1));
    assert.ok(near(r.x * f.x + r.z * f.z, 0));
  }
});

test('pressing "pan right" moves the focus to the right of the screen', () => {
  const rig = createCameraRig({ yaw: 0, pitch: 0.36, dist: 9.8 });
  panByDirection(rig, 1, 0, 3, OUTDOOR_LIMITS);
  // yaw 0: camera sits at +z looking to -z, so screen-right is +x
  assert.ok(near(rig.panTargetX, 3));
  assert.ok(near(rig.panTargetZ, 0));
  panByDirection(rig, 0, 1, 2, OUTDOOR_LIMITS);
  // forward = into the screen = -z
  assert.ok(near(rig.panTargetZ, -2));
});

test('dragging the ground right shifts the camera left, dragging down looks farther ahead', () => {
  const rig = createCameraRig({ yaw: 0, pitch: 0.36, dist: 10 });
  panByPixels(rig, 100, 0, OUTDOOR_LIMITS);
  assert.ok(rig.panTargetX < 0, 'drag right => view moves left');
  const rig2 = createCameraRig({ yaw: 0, pitch: 0.36, dist: 10 });
  panByPixels(rig2, 0, 100, OUTDOOR_LIMITS);
  assert.ok(rig2.panTargetZ < 0, 'drag down => view moves forward (away from camera)');
});

test('pan is clamped to the radius so the player is never lost', () => {
  const rig = createCameraRig();
  for (let i = 0; i < 200; i += 1) panByDirection(rig, 1, 1, 2, OUTDOOR_LIMITS);
  assert.ok(Math.hypot(rig.panTargetX, rig.panTargetZ) <= OUTDOOR_LIMITS.maxPanRadius + 1e-9);
  const indoor = createCameraRig();
  for (let i = 0; i < 200; i += 1) panByPixels(indoor, -300, 300, INDOOR_LIMITS);
  assert.ok(Math.hypot(indoor.panTargetX, indoor.panTargetZ) <= INDOOR_LIMITS.maxPanRadius + 1e-9);
});

test('pan keeps following the player and smooths toward its target', () => {
  const rig = createCameraRig();
  panByDirection(rig, 1, 0, 6, OUTDOOR_LIMITS);
  assert.ok(isPanned(rig));
  for (let i = 0; i < 120; i += 1) stepCameraRig(rig, 1 / 60);
  assert.ok(Math.abs(rig.panX - 6) < 0.05, 'smoothed pan converges');
  const pose = computeCameraPose(rig, 5, 5);
  assert.ok(near(pose.focusX, 5 + rig.panX));
  assert.ok(near(pose.focusZ, 5 + rig.panZ));
});

test('resetPan and resetView recentre the camera', () => {
  const rig = createCameraRig();
  panByDirection(rig, 1, 1, 4, OUTDOOR_LIMITS);
  orbitByPixels(rig, 80, 40, OUTDOOR_LIMITS);
  zoomBy(rig, 4, OUTDOOR_LIMITS);
  resetPan(rig, true);
  assert.equal(rig.panX, 0);
  assert.equal(rig.panTargetZ, 0);
  assert.ok(!isPanned(rig));
  resetView(rig, { yaw: 0.12, pitch: 0.36, dist: 9.8 });
  assert.equal(rig.yawTarget, 0.12);
  assert.equal(rig.distTarget, 9.8);
});

test('orbit and zoom respect limits', () => {
  const rig = createCameraRig();
  orbitByPixels(rig, 0, 100000, OUTDOOR_LIMITS);
  assert.equal(rig.pitchTarget, OUTDOOR_LIMITS.maxPitch);
  orbitByPixels(rig, 0, -100000, OUTDOOR_LIMITS);
  assert.equal(rig.pitchTarget, OUTDOOR_LIMITS.minPitch);
  zoomBy(rig, 999, OUTDOOR_LIMITS);
  assert.equal(rig.distTarget, OUTDOOR_LIMITS.maxDist);
  zoomBy(rig, -999, OUTDOOR_LIMITS);
  assert.equal(rig.distTarget, OUTDOOR_LIMITS.minDist);
});
