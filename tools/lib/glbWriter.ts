/**
 * Dependency-free glTF-binary (.glb) writer for the parsed Abbasiyah OBJ models.
 *
 * Output per model: one node -> one mesh -> one primitive per material, with
 *  - welded, indexed POSITION data (flat shading means no normals are needed; three's GLTFLoader
 *    switches the material to flatShading when NORMAL is absent),
 *  - Y-up, grounded (lowest vertex at y = 0) so the runtime needs no per-model bounds,
 *  - material names preserved (the game finds night-glow materials by name) and colours converted
 *    from the OBJ's sRGB Kd values to glTF's linear baseColorFactor.
 *
 * Draco compression is a separate optional stage (see dracoCompress.ts).
 */
import type { ParsedObj } from './objParser.ts';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

const FLOAT = 5126;
const USHORT = 5123;
const UINT = 5125;
const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;

export function srgbToLinear(channel8: number): number {
  const c = channel8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

interface WeldedPrimitive {
  material: string;
  positions: Float32Array;
  indices: Uint16Array | Uint32Array;
  min: [number, number, number];
  max: [number, number, number];
}

function weld(positions: number[], dropY: number, material: string): WeldedPrimitive {
  const map = new Map<string, number>();
  const verts: number[] = [];
  const idx: number[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  for (let i = 0; i < positions.length; i += 3) {
    const x = Math.fround(positions[i]);
    const y = Math.fround(positions[i + 1] + dropY);
    const z = Math.fround(positions[i + 2]);
    const key = `${x.toFixed(5)}|${y.toFixed(5)}|${z.toFixed(5)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = verts.length / 3;
      map.set(key, id);
      verts.push(x, y, z);
      if (x < min[0]) min[0] = x;
      if (y < min[1]) min[1] = y;
      if (z < min[2]) min[2] = z;
      if (x > max[0]) max[0] = x;
      if (y > max[1]) max[1] = y;
      if (z > max[2]) max[2] = z;
    }
    idx.push(id);
  }

  const vertexCount = verts.length / 3;
  return {
    material,
    positions: new Float32Array(verts),
    indices: vertexCount <= 65535 ? new Uint16Array(idx) : new Uint32Array(idx),
    min,
    max,
  };
}

const pad4 = (n: number) => (n + 3) & ~3;

export function parsedObjToGlb(parsed: ParsedObj, generator = 'the-golden-age convert-models'): Uint8Array {
  const dropY = -parsed.bounds.min[1];
  const prims = parsed.groups.map((g) => weld(g.positions, dropY, g.material));

  const materialNames = Array.from(new Set(prims.map((p) => p.material)));
  const materials = materialNames.map((name) => {
    const def = parsed.materials[name];
    const r = (def.color >> 16) & 255;
    const g = (def.color >> 8) & 255;
    const b = def.color & 255;
    const mat: Record<string, unknown> = {
      name,
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b), def.opacity],
        roughnessFactor: 0.86,
        metallicFactor: 0.04,
      },
    };
    if (def.opacity < 1) mat.alphaMode = 'BLEND';
    return mat;
  });

  // ---- binary buffer + views/accessors --------------------------------------------------
  const chunks: Uint8Array[] = [];
  const bufferViews: unknown[] = [];
  const accessors: unknown[] = [];
  let offset = 0;

  const addView = (data: ArrayBufferView, target: number): number => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const padded = new Uint8Array(pad4(bytes.byteLength));
    padded.set(bytes);
    chunks.push(padded);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
    offset += padded.byteLength;
    return bufferViews.length - 1;
  };

  const primitives = prims.map((p) => {
    const posView = addView(p.positions, ARRAY_BUFFER);
    accessors.push({
      bufferView: posView,
      componentType: FLOAT,
      count: p.positions.length / 3,
      type: 'VEC3',
      min: p.min,
      max: p.max,
    });
    const posAcc = accessors.length - 1;

    const idxView = addView(p.indices, ELEMENT_ARRAY_BUFFER);
    accessors.push({
      bufferView: idxView,
      componentType: p.indices instanceof Uint16Array ? USHORT : UINT,
      count: p.indices.length,
      type: 'SCALAR',
    });
    const idxAcc = accessors.length - 1;

    return {
      attributes: { POSITION: posAcc },
      indices: idxAcc,
      material: materialNames.indexOf(p.material),
      mode: 4,
    };
  });

  const json = {
    asset: { version: '2.0', generator },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: parsed.name, mesh: 0 }],
    meshes: [{ name: parsed.name, primitives }],
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };

  // ---- container ---------------------------------------------------------------------------
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadded = new Uint8Array(pad4(jsonBytes.byteLength)).fill(0x20); // pad JSON with spaces
  jsonPadded.set(jsonBytes);

  const bin = new Uint8Array(offset);
  let o = 0;
  for (const c of chunks) {
    bin.set(c, o);
    o += c.byteLength;
  }

  const total = 12 + 8 + jsonPadded.byteLength + 8 + bin.byteLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonPadded.byteLength, true);
  view.setUint32(16, CHUNK_JSON, true);
  out.set(jsonPadded, 20);
  const binHeader = 20 + jsonPadded.byteLength;
  view.setUint32(binHeader, bin.byteLength, true);
  view.setUint32(binHeader + 4, CHUNK_BIN, true);
  out.set(bin, binHeader + 8);
  return out;
}
