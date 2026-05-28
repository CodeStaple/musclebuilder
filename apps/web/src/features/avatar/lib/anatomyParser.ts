import * as THREE from "three";
import type { MuscleId } from "../model/muscles";
import { classifyMeshName, HEAD_REGEX, matchMuscleId, type MeshExtras } from "./muscleMeshMap";

export type AnatomyLayer = "skin" | "muscle" | "skeleton" | "other";

export interface TaggedMesh {
  mesh: THREE.Mesh;
  name: string;
  layer: AnatomyLayer;
  muscleId: MuscleId | null;
  /** World-space geometry (transform baked in) */
  geometry: THREE.BufferGeometry;
}

export interface MuscleBounds {
  center: THREE.Vector3;
  radius: number;
}

export interface ParsedAnatomy {
  skinMeshes: TaggedMesh[];
  muscleMeshes: TaggedMesh[];
  skeletonMeshes: TaggedMesh[];
  otherMeshes: TaggedMesh[];
  muscleBounds: Partial<Record<MuscleId, MuscleBounds>>;
  /** Bounding sphere of detected facial / cranial meshes (drone-helmet target) */
  headBounds: MuscleBounds | null;
  rootCenter: THREE.Vector3;
  rootScale: number;
}

function meshName(obj: THREE.Object3D): string {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.name) parts.unshift(cur.name);
    cur = cur.parent;
  }
  return parts.join("/") || obj.uuid;
}

function bakeWorldGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const geo = mesh.geometry.clone();
  mesh.updateWorldMatrix(true, false);
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
}

function ensureMesh(obj: THREE.Object3D): THREE.Mesh | null {
  if (obj instanceof THREE.Mesh && obj.geometry) return obj;
  return null;
}

function meshExtras(mesh: THREE.Mesh): MeshExtras | undefined {
  let cur: THREE.Object3D | null = mesh;
  while (cur) {
    const data = cur.userData as MeshExtras | undefined;
    if (data?.type) return data;
    cur = cur.parent;
  }
  return mesh.userData as MeshExtras | undefined;
}

export function parseAnatomy(root: THREE.Object3D): ParsedAnatomy {
  const skinMeshes: TaggedMesh[] = [];
  const muscleMeshes: TaggedMesh[] = [];
  const skeletonMeshes: TaggedMesh[] = [];
  const otherMeshes: TaggedMesh[] = [];
  const boundsByMuscle = new Map<MuscleId, THREE.Box3>();
  const headBox = new THREE.Box3();
  headBox.makeEmpty();

  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    const mesh = ensureMesh(obj);
    if (!mesh) return;

    const name = meshName(mesh);
    const extras = meshExtras(mesh);
    const layer = classifyMeshName(name, extras);
    const isHead = HEAD_REGEX.test(name) || HEAD_REGEX.test(extras?.nameDetail ?? "") || HEAD_REGEX.test(extras?.name ?? "");
    const muscleId = layer === "muscle" && !isHead ? matchMuscleId(name, extras) : null;
    const geometry = bakeWorldGeometry(mesh);

    const tagged: TaggedMesh = { mesh, name, layer, muscleId, geometry };

    switch (layer) {
      case "skin":
        skinMeshes.push(tagged);
        break;
      case "muscle":
        muscleMeshes.push(tagged);
        break;
      case "skeleton":
        skeletonMeshes.push(tagged);
        break;
      default:
        otherMeshes.push(tagged);
    }

    if (muscleId) {
      const box = new THREE.Box3().setFromBufferAttribute(
        geometry.getAttribute("position") as THREE.BufferAttribute,
      );
      const existing = boundsByMuscle.get(muscleId);
      if (existing) existing.union(box);
      else boundsByMuscle.set(muscleId, box);
    }

    if (isHead) {
      const box = new THREE.Box3().setFromBufferAttribute(
        geometry.getAttribute("position") as THREE.BufferAttribute,
      );
      headBox.union(box);
    }
  });

  const muscleBounds: Partial<Record<MuscleId, MuscleBounds>> = {};
  for (const [id, box] of boundsByMuscle) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    const size = new THREE.Vector3();
    box.getSize(size);
    const radius = Math.max(size.x, size.y, size.z) * 0.55;
    muscleBounds[id] = { center, radius };
  }

  const fullBox = new THREE.Box3();
  for (const t of [...skinMeshes, ...muscleMeshes, ...skeletonMeshes]) {
    fullBox.expandByObject(new THREE.Mesh(t.geometry));
  }
  if (fullBox.isEmpty()) fullBox.setFromObject(root);

  const rootCenter = new THREE.Vector3();
  fullBox.getCenter(rootCenter);
  const fullSize = new THREE.Vector3();
  fullBox.getSize(fullSize);
  const height = fullSize.y || 1.8;
  const rootScale = 1.75 / height;

  let headBounds: MuscleBounds | null = null;
  if (!headBox.isEmpty()) {
    const center = new THREE.Vector3();
    headBox.getCenter(center);
    const size = new THREE.Vector3();
    headBox.getSize(size);
    // Sanity cap: a real human head + jaw spans ≲ 38% of body height. Larger means the
    // regex over-matched (e.g. "head of biceps"). Skip the cap for synthetic scenes
    // where the body itself is shorter than ~0.6 units (mostly tests).
    const bodyHeight = fullSize.y || 1.8;
    const largestDim = Math.max(size.x, size.y, size.z);
    const overSized = bodyHeight >= 0.6 && largestDim > bodyHeight * 0.4;
    if (largestDim > 0 && !overSized) {
      const radius = largestDim * 0.55;
      headBounds = { center, radius };
    }
  }

  return {
    skinMeshes,
    muscleMeshes,
    skeletonMeshes,
    otherMeshes,
    muscleBounds,
    headBounds,
    rootCenter,
    rootScale,
  };
}

export function applyAnatomyTransform(parsed: ParsedAnatomy): THREE.Vector3 {
  return new THREE.Vector3(
    -parsed.rootCenter.x * parsed.rootScale,
    -parsed.rootCenter.y * parsed.rootScale + 0.875,
    -parsed.rootCenter.z * parsed.rootScale,
  );
}

/** Bake scale + centering into parsed geometries and muscle bounds */
export function normalizeParsedAnatomy(parsed: ParsedAnatomy): void {
  const offset = applyAnatomyTransform(parsed);
  const matrix = new THREE.Matrix4().compose(
    offset,
    new THREE.Quaternion(),
    new THREE.Vector3(parsed.rootScale, parsed.rootScale, parsed.rootScale),
  );

  for (const layer of [
    parsed.skinMeshes,
    parsed.muscleMeshes,
    parsed.skeletonMeshes,
    parsed.otherMeshes,
  ]) {
    for (const tagged of layer) {
      tagged.geometry.applyMatrix4(matrix);
    }
  }

  for (const bounds of Object.values(parsed.muscleBounds)) {
    if (!bounds) continue;
    bounds.center.applyMatrix4(matrix);
    bounds.radius *= parsed.rootScale;
  }

  if (parsed.headBounds) {
    parsed.headBounds.center.applyMatrix4(matrix);
    parsed.headBounds.radius *= parsed.rootScale;
  }
}

let globalMuscleBounds: Partial<Record<MuscleId, MuscleBounds>> = {};
let boundsVersion = 0;

export function setGlobalMuscleBounds(bounds: Partial<Record<MuscleId, MuscleBounds>>) {
  globalMuscleBounds = bounds;
  boundsVersion += 1;
}

export function getGlobalMuscleBounds(): Partial<Record<MuscleId, MuscleBounds>> {
  return globalMuscleBounds;
}

export function getBoundsVersion() {
  return boundsVersion;
}
