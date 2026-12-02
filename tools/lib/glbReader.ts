/** Tiny GLB inspector: used by tests and by the converter's summary output. */

export interface GlbContents {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
  bin: Uint8Array;
}

export function readGlb(data: Uint8Array): GlbContents {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB (bad magic)');
  if (view.getUint32(4, true) !== 2) throw new Error('unsupported GLB version');
  if (view.getUint32(8, true) !== data.byteLength) throw new Error('GLB length mismatch');

  let offset = 12;
  let json: unknown = null;
  let bin: Uint8Array = new Uint8Array(0);
  while (offset < data.byteLength) {
    const len = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (type === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder().decode(data.subarray(start, start + len)));
    } else if (type === 0x004e4942) {
      bin = data.subarray(start, start + len);
    }
    offset = start + len;
  }
  if (!json) throw new Error('GLB has no JSON chunk');
  return { json, bin };
}

/** Read an accessor (no sparse / normalised support - enough for POSITION + indices). */
export function readAccessor(glb: GlbContents, index: number): Float32Array | Uint16Array | Uint32Array {
  const acc = glb.json.accessors[index];
  const view = glb.json.bufferViews[acc.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type as string] as number;
  const byteOffset = glb.bin.byteOffset + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const count = acc.count * comps;
  switch (acc.componentType) {
    case 5126:
      return new Float32Array(glb.bin.buffer, byteOffset, count);
    case 5123:
      return new Uint16Array(glb.bin.buffer, byteOffset, count);
    case 5125:
      return new Uint32Array(glb.bin.buffer, byteOffset, count);
    default:
      throw new Error(`unsupported componentType ${acc.componentType}`);
  }
}

/** True when the file uses KHR_draco_mesh_compression. */
export function isDracoCompressed(glb: GlbContents): boolean {
  return (glb.json.extensionsUsed ?? []).includes('KHR_draco_mesh_compression');
}
