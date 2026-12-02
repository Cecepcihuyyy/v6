import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  ABBASID_PROPS,
  getModelUrl,
  planPropBatches,
  type ModelKey,
  type PropPlacement,
} from './abbasidProps';
import {
  createInstancedParts,
  flattenToParts,
  type BatchPart,
  type Disposable,
} from './instancing3d';

/**
 * Loads the Abbasiyah 3D World Production Upgrade models (.glb, optionally Draco compressed, built
 * by `npm run models:build`) and draws every placement of a model with a single InstancedMesh per
 * material. Everything is optional: if a file fails to load the world still plays.
 */

function baseUrl(): string {
  try {
    return import.meta.env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

/** Shared for the page's lifetime: the Draco workers are cheap and re-creating them races StrictMode remounts. */
let gltfLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    const draco = new DRACOLoader();
    // Decoder files are copied from three/examples to public/draco/ by tools/copy-draco-decoder.mjs.
    draco.setDecoderPath(`${baseUrl()}draco/`);
    gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(draco);
  }
  return gltfLoader;
}

const partsCache = new Map<ModelKey, Promise<BatchPart[] | null>>();

/** Load one model as batched parts (geometry + material per draw call). Cached per model. */
export function loadModelParts(key: ModelKey): Promise<BatchPart[] | null> {
  const cached = partsCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    try {
      const gltf = await getLoader().loadAsync(getModelUrl(key, baseUrl()));
      gltf.scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          // Low-poly look: GLBs carry no normals, so shade per face.
          (m as THREE.MeshStandardMaterial).flatShading = true;
          m.needsUpdate = true;
        }
      });
      return flattenToParts(gltf.scene);
    } catch (err) {
      console.warn(`[Abbasiyah] gagal memuat model ${key}`, err);
      return null;
    }
  })();
  partsCache.set(key, promise);
  return promise;
}

export interface BuiltProps {
  /** InstancedMeshes per model (one per material). */
  meshesByModel: Map<ModelKey, THREE.InstancedMesh[]>;
  /** Materials whose emissive intensity follows the night factor. */
  glowMaterials: THREE.MeshStandardMaterial[];
}

const GLOW_MATERIAL_NAMES = new Set(['gold', 'lamp', 'glow', 'rooflight']);

/**
 * Build every model of `placements`. Async because models are fetched; resolves with what was
 * built (missing models are skipped).
 */
export async function buildAbbasidProps(
  parent: THREE.Object3D,
  disposables: Disposable[],
  placements: PropPlacement[] = ABBASID_PROPS,
  isCancelled: () => boolean = () => false
): Promise<BuiltProps> {
  const result: BuiltProps = { meshesByModel: new Map(), glowMaterials: [] };
  const plan = planPropBatches(placements);
  const loaded = await Promise.all(plan.map((b) => loadModelParts(b.model)));
  if (isCancelled()) return result;

  plan.forEach((batch, i) => {
    const parts = loaded[i];
    if (!parts) return;

    if (batch.glowsAtNight) {
      for (const part of parts) {
        const mat = part.material as THREE.MeshStandardMaterial;
        if (!Array.isArray(part.material) && GLOW_MATERIAL_NAMES.has(mat.name)) {
          mat.emissive = new THREE.Color(0xffa63d);
          mat.emissiveIntensity = 0.15;
          if (!result.glowMaterials.includes(mat)) result.glowMaterials.push(mat);
        }
      }
    }

    const meshes = createInstancedParts(parts, batch.transforms, batch.model, disposables);
    for (const m of meshes) {
      parent.add(m);
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      disposables.push(m.geometry, ...mats);
    }
    result.meshesByModel.set(batch.model, meshes);
  });
  return result;
}
