import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMtl, parseObj } from './objParser.ts';

test('parseMtl reads Kd, Ns and d', () => {
  const m = parseMtl('newmtl wood\nKd 1 0.5 0\nNs 32\nd 0.5\nnewmtl b\nKd 0 0 1\n');
  assert.equal(m.wood.color, 0xff8000);
  assert.equal(m.wood.shininess, 32);
  assert.equal(m.wood.opacity, 0.5);
  assert.equal(m.b.color, 0x0000ff);
});

test('quads are triangulated and grouped by material', () => {
  const obj = `v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nusemtl a\nf 1 2 3 4\n`;
  const p = parseObj(obj, 'newmtl a\nKd 1 0 0\n', 'y');
  assert.equal(p.triangleCount, 2);
  assert.equal(p.groups.length, 1);
  assert.equal(p.groups[0].positions.length, 2 * 3 * 3);
  // CCW quad in the XY plane faces +Z
  assert.ok(Math.abs(p.groups[0].normals[2] - 1) < 1e-9);
});

test('Z-up models are rotated to Y-up (height ends on Y)', () => {
  // a vertical wall 2 wide (x), 3 deep (y), 5 tall (z) in Blender space
  const obj = `v 0 0 0\nv 2 0 0\nv 2 0 5\nv 0 0 5\nf 1 2 3 4\n`;
  const p = parseObj(obj, null, 'z');
  assert.equal(p.bounds.max[1], 5);
  assert.equal(p.bounds.min[1], 0);
});

test('face records with v/vt/vn and negative indices are supported; degenerate faces are skipped', () => {
  const obj = `v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1/1/1 2/2/1 3/3/1\nf -3 -2 -1\nf 1 1 1\n`;
  const p = parseObj(obj, null, 'y');
  assert.equal(p.triangleCount, 2);
  assert.ok(p.materials.default);
});
