/**
 * GPU instancing helpers (Three.js).
 *
 * Draw-call budget matters most when the teacher flies the drone over the whole city, because
 * every building and prop is then in view at once. Two tricks keep it low:
 *
 *  1. Static batching: an object made of many small meshes (a house = walls, beams, windows ...) is
 *     flattened so that all meshes sharing one material become ONE geometry => draw calls per
 *     object = number of materials, not number of meshes.
 *  2. Instancing: that flattened object is drawn with `THREE.InstancedMesh`, so N copies of the same
 *     house / palm / lantern cost the same draw calls as one.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { composeYawMatrix, type InstanceTransform } from './instancePlan';
import { createBuilding3D } from './models3d';
import type { ProceduralTextureSet } from './textures3d';
import type { BuildingBatch3D } from './worldLayout3d';

export interface Disposable {
  dispose: () => void;
}

/** One draw call worth of geometry: everything of an object that uses the same material. */
export interface BatchPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  castShadow: boolean;
  receiveShadow: boolean;
}

/** Mirrored meshes (negative scale) have inverted winding once baked; flip it back. */
function flipWinding(geo: THREE.BufferGeometry): void {
  let index = geo.getIndex();
  if (!index) {
    const count = geo.getAttribute('position').count;
    const seq = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) seq[i] = i;
    geo.setIndex(new THREE.BufferAttribute(seq, 1));
    index = geo.getIndex();
  }
  const arr = index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const tmp = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = tmp;
  }
  index!.needsUpdate = true;
}

/** Make a set of geometries mergeable: same attributes, all indexed or all non-indexed. */
function normaliseForMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  const common = Object.keys(geos[0].attributes).filter((n) => geos.every((g) => g.attributes[n]));
  for (const g of geos) {
    for (const name of Object.keys(g.attributes)) {
      if (!common.includes(name)) g.deleteAttribute(name);
    }
  }
  const indexed = geos.filter((g) => g.index).length;
  if (indexed > 0 && indexed < geos.length) {
    return geos.map((g) => (g.index ? g.toNonIndexed() : g));
  }
  return geos;
}

/**
 * Flatten an object tree into one part per (material, shadow flags). The root's own transform is
 * ignored: parts are expressed in the root's local space. Falls back to one part per mesh if
 * geometries cannot be merged.
 */
export function flattenToParts(root: THREE.Object3D): BatchPart[] {
  root.updateWorldMatrix(true, true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const local = new THREE.Matrix4();

  interface Bucket {
    material: THREE.Material | THREE.Material[];
    castShadow: boolean;
    receiveShadow: boolean;
    geos: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, Bucket>();
  const standalone: BatchPart[] = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || !mesh.visible) return;

    local.multiplyMatrices(inverseRoot, mesh.matrixWorld);
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(local);
    if (local.determinant() < 0) flipWinding(geo);

    if (Array.isArray(mesh.material)) {
      // Multi-material meshes keep their geometry groups: not merged.
      standalone.push({
        geometry: geo,
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
      });
      return;
    }
    const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geos: [],
      };
      buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
  });

  const parts: BatchPart[] = [...standalone];
  for (const b of buckets.values()) {
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(normaliseForMerge(b.geos), false);
    if (merged) {
      parts.push({
        geometry: merged,
        material: b.material,
        castShadow: b.castShadow,
        receiveShadow: b.receiveShadow,
      });
    } else {
      for (const g of b.geos) {
        parts.push({
          geometry: g,
          material: b.material,
          castShadow: b.castShadow,
          receiveShadow: b.receiveShadow,
        });
      }
    }
  }
  return parts;
}

/** One `InstancedMesh` per part, all sharing the same instance transforms. */
export function createInstancedParts(
  parts: BatchPart[],
  transforms: InstanceTransform[],
  name: string,
  disposables: Disposable[]
): THREE.InstancedMesh[] {
  const matrices = new THREE.Matrix4();
  const out: THREE.InstancedMesh[] = [];

  parts.forEach((part, partIndex) => {
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, transforms.length);
    mesh.name = `${name}#${partIndex}`;
    transforms.forEach((t, i) => {
      matrices.fromArray(composeYawMatrix(t));
      mesh.setMatrixAt(i, matrices);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    // Culling and raycasts (camera wall-occlusion) need a bound that covers every instance.
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    out.push(mesh);
    disposables.push(mesh);
  });
  return out;
}

export interface BuiltBuildings {
  group: THREE.Group;
  /** Meshes of solid buildings: the follow-camera is pulled in when they block the view. */
  occluders: THREE.Object3D[];
  /** Number of InstancedMesh objects created (= draw calls for the buildings, before shadows). */
  meshCount: number;
}

/** Build the procedural Baghdad buildings as instanced, material-batched meshes. */
export function buildBuildingBatches(
  plan: BuildingBatch3D[],
  textures: ProceduralTextureSet,
  disposables: Disposable[]
): BuiltBuildings {
  const group = new THREE.Group();
  group.name = 'buildings';
  const occluders: THREE.Object3D[] = [];
  let meshCount = 0;

  for (const batch of plan) {
    const template = createBuilding3D(batch.template, textures);
    const parts = flattenToParts(template);
    for (const p of parts) {
      disposables.push(p.geometry);
      for (const m of Array.isArray(p.material) ? p.material : [p.material]) disposables.push(m);
    }
    const meshes = createInstancedParts(parts, batch.instances, batch.key, disposables);
    group.add(...meshes);
    if (batch.solid) occluders.push(...meshes);
    meshCount += meshes.length;
  }
  return { group, occluders, meshCount };
}
