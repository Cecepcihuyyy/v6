/**
 * Optional Draco stage. Uses glTF-Transform + draco3dgltf (devDependencies); they are loaded lazily
 * so `--no-draco` runs without them.
 */

export type GlbCompressor = (glb: Uint8Array) => Promise<Uint8Array>;

const MISSING_HINT =
  'Draco compression needs the dev dependencies @gltf-transform/core, @gltf-transform/extensions, ' +
  '@gltf-transform/functions and draco3dgltf. Run `npm install`, or pass --no-draco.';

export async function createDracoCompressor(): Promise<GlbCompressor> {
  // Variable specifiers keep TypeScript / bundlers from resolving these at build time.
  const load = async (name: string) => {
    try {
      return await import(name);
    } catch (err) {
      throw new Error(`${MISSING_HINT}\n(${(err as Error).message})`);
    }
  };
  const core = await load('@gltf-transform/core');
  const ext = await load('@gltf-transform/extensions');
  const fns = await load('@gltf-transform/functions');
  const draco3dMod = await load('draco3dgltf');
  const draco3d = draco3dMod.default ?? draco3dMod;

  const io = new core.NodeIO()
    .registerExtensions([ext.KHRDracoMeshCompression])
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });

  return async (glb) => {
    const doc = await io.readBinary(glb);
    await doc.transform(fns.draco({ method: 'edgebreaker', quantizePosition: 14 }));
    return io.writeBinary(doc);
  };
}
