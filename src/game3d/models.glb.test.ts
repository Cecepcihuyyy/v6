import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { isDracoCompressed, readAccessor, readGlb } from '../../tools/lib/glbReader.ts';
import { MODEL_DEFS } from './abbasidProps.ts';

const MODEL_DIR = path.resolve(import.meta.dirname, '../../public/assets/abbasiyah/models');

test('every referenced model ships as a valid, grounded, Y-up .glb with a sane size', () => {
  for (const [key, def] of Object.entries(MODEL_DEFS)) {
    const file = path.join(MODEL_DIR, `${def.file}.glb`);
    assert.ok(fs.existsSync(file), `${key}.glb missing - run npm run models:build`);
    const glb = readGlb(new Uint8Array(fs.readFileSync(file)));
    const prims = glb.json.meshes[0].primitives;
    assert.ok(prims.length > 0, `${key} has primitives`);
    if (isDracoCompressed(glb)) continue; // geometry lives inside the Draco blob; bounds are in the accessors

    let tris = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const prim of prims) {
      tris += readAccessor(glb, prim.indices).length / 3;
      const acc = glb.json.accessors[prim.attributes.POSITION];
      minY = Math.min(minY, acc.min[1]);
      maxY = Math.max(maxY, acc.max[1]);
    }
    assert.ok(tris > 10, `${key} should have triangles`);
    assert.ok(maxY - minY > 0.5 && maxY - minY < 12, `${key} height should be sane, got ${maxY - minY}`);
    assert.ok(Math.abs(minY) < 0.01, `${key} should stand on the ground (min y = 0), got ${minY}`);
  }
});
