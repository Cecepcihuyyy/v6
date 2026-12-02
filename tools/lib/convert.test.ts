import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { isDracoCompressed, readAccessor, readGlb } from './glbReader.ts';
import { parsedObjToGlb, srgbToLinear } from './glbWriter.ts';
import { parseObj } from './objParser.ts';
import { detectUpAxis, KNOWN_UP_AXIS, resolveUpAxis } from './upAxis.ts';

const SRC = path.resolve(import.meta.dirname, '../source-models/abbasiyah');
const objNames = fs.readdirSync(SRC).filter((f) => f.endsWith('.obj')).map((f) => f.slice(0, -4));

function load(name: string) {
  const obj = fs.readFileSync(path.join(SRC, `${name}.obj`), 'utf8');
  const mtl = fs.existsSync(path.join(SRC, `${name}.mtl`)) ? fs.readFileSync(path.join(SRC, `${name}.mtl`), 'utf8') : null;
  const raw = parseObj(obj, mtl, 'y', name);
  const up = resolveUpAxis(name, raw.bounds);
  return { parsed: up === 'y' ? raw : parseObj(obj, mtl, up, name), up };
}

test('axis detection agrees with every model whose axis was verified by hand', () => {
  for (const [name, up] of Object.entries(KNOWN_UP_AXIS)) {
    const obj = fs.readFileSync(path.join(SRC, `${name}.obj`), 'utf8');
    const raw = parseObj(obj, null, 'y', name);
    assert.equal(detectUpAxis(raw.bounds), up, `${name}`);
  }
});

test('srgbToLinear matches the reference curve', () => {
  assert.equal(srgbToLinear(0), 0);
  assert.ok(Math.abs(srgbToLinear(255) - 1) < 1e-9);
  assert.ok(Math.abs(srgbToLinear(128) - 0.2158605) < 1e-6);
});

test('all source models convert to valid GLBs that keep every triangle', () => {
  assert.ok(objNames.length >= 40, 'expected the whole pack');
  for (const name of objNames) {
    const { parsed } = load(name);
    assert.ok(parsed.triangleCount > 0, `${name} has triangles`);
    const glb = readGlb(parsedObjToGlb(parsed));
    assert.ok(!isDracoCompressed(glb));

    let tris = 0;
    for (const prim of glb.json.meshes[0].primitives) {
      const idx = readAccessor(glb, prim.indices);
      assert.equal(idx.length % 3, 0);
      tris += idx.length / 3;
      const pos = readAccessor(glb, prim.attributes.POSITION);
      const count = pos.length / 3;
      for (let i = 0; i < idx.length; i += 1) assert.ok(idx[i] < count, `${name} index in range`);
    }
    assert.equal(tris, parsed.triangleCount, `${name} triangle count preserved`);
  }
});

test('models are grounded at y = 0, Y-up, and welded (fewer vertices than corners)', () => {
  for (const name of ['Palm_Tree', 'Street_Lantern', 'Round_City_Gate', 'Abbasid_Congregational_Mosque']) {
    const { parsed } = load(name);
    const glb = readGlb(parsedObjToGlb(parsed));
    let minY = Infinity;
    let maxY = -Infinity;
    let verts = 0;
    for (const prim of glb.json.meshes[0].primitives) {
      const acc = glb.json.accessors[prim.attributes.POSITION];
      minY = Math.min(minY, acc.min[1]);
      maxY = Math.max(maxY, acc.max[1]);
      verts += acc.count;
    }
    assert.ok(Math.abs(minY) < 1e-5, `${name} min y ${minY}`);
    assert.ok(maxY > 1, `${name} has height`);
    assert.ok(verts < parsed.triangleCount * 3, `${name} vertices welded`);
  }
});

test('material names and colours survive (linear baseColorFactor)', () => {
  const { parsed } = load('Street_Lantern');
  const glb = readGlb(parsedObjToGlb(parsed));
  const names = glb.json.materials.map((m: { name: string }) => m.name).sort();
  assert.deepEqual(names, Array.from(new Set(parsed.groups.map((g) => g.material))).sort());
  for (const m of glb.json.materials) {
    const def = parsed.materials[m.name];
    const f = m.pbrMetallicRoughness.baseColorFactor;
    assert.ok(Math.abs(f[0] - srgbToLinear((def.color >> 16) & 255)) < 1e-9);
    assert.ok(m.doubleSided);
  }
});

test('GLB container is 4-byte aligned and self-consistent', () => {
  const { parsed } = load('Observatory');
  const bytes = parsedObjToGlb(parsed);
  assert.equal(bytes.byteLength % 4, 0);
  const glb = readGlb(bytes);
  for (const v of glb.json.bufferViews) assert.equal(v.byteOffset % 4, 0);
  assert.ok(glb.json.buffers[0].byteLength <= glb.bin.byteLength);
});
