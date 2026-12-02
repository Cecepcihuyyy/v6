import test from 'node:test';
import assert from 'node:assert/strict';
import { SnapshotBuffer } from './snapshotInterpolation.ts';

const pose = (x: number, z: number, yaw = 0) => ({ x, y: 0, z, yaw });

test('empty buffer returns null; single snapshot is held', () => {
  const b = new SnapshotBuffer();
  assert.equal(b.sample(100), null);
  b.push(100, pose(3, 4));
  assert.deepEqual(b.sample(500), pose(3, 4));
});

test('interpolates linearly between two snapshots', () => {
  const b = new SnapshotBuffer();
  b.push(0, pose(0, 0));
  b.push(100, pose(3, 4));
  const s = b.sample(50)!;
  assert.ok(Math.abs(s.x - 1.5) < 1e-9);
  assert.ok(Math.abs(s.z - 2) < 1e-9);
});

test('out-of-order snapshots are sorted and duplicates replaced', () => {
  const b = new SnapshotBuffer();
  b.push(100, pose(10, 0));
  b.push(0, pose(0, 0));
  b.push(100, pose(8, 0));
  assert.equal(b.length, 2);
  assert.ok(Math.abs(b.sample(50)!.x - 4) < 1e-9);
});

test('yaw interpolates along the shortest arc', () => {
  const b = new SnapshotBuffer();
  b.push(0, pose(0, 0, Math.PI - 0.1));
  b.push(100, pose(0, 0, -Math.PI + 0.1));
  const yaw = b.sample(50)!.yaw;
  // Halfway along the short arc is +/-PI, never ~0.
  assert.ok(Math.abs(Math.abs(yaw) - Math.PI) < 1e-6);
});

test('extrapolation is capped, then the pose holds', () => {
  const b = new SnapshotBuffer({ maxExtrapolateMs: 100 });
  b.push(0, pose(0, 0));
  b.push(100, pose(1, 0));
  assert.ok(Math.abs(b.sample(150)!.x - 1.5) < 1e-9);
  assert.ok(Math.abs(b.sample(10_000)!.x - 2) < 1e-9);
});

test('large jumps (teleports) snap instead of sliding across the map', () => {
  const b = new SnapshotBuffer({ snapDistance: 10 });
  b.push(0, pose(0, 0));
  b.push(100, pose(50, 0));
  assert.equal(b.sample(40)!.x, 0);
  assert.equal(b.sample(60)!.x, 50);
});

test('buffer length is bounded', () => {
  const b = new SnapshotBuffer({ maxLength: 5 });
  for (let i = 0; i < 20; i += 1) b.push(i * 50, pose(i, 0));
  assert.equal(b.length, 5);
});
