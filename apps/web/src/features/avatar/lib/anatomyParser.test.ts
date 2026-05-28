import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { normalizeParsedAnatomy, parseAnatomy } from "./anatomyParser";

function boxGeometry(name: string, position: [number, number, number], size = 0.2): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size, size, size);
  const mat = new THREE.MeshBasicMaterial();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(...position);
  return mesh;
}

function mockAnatomyScene(): THREE.Group {
  const root = new THREE.Group();
  root.name = "AnatomyRoot";

  root.add(boxGeometry("Pectoralis_major_L_clavicular", [0, 1.4, 0.15]));
  root.add(boxGeometry("Pectoralis_major_L_sternal", [0, 1.2, 0.15]));
  root.add(boxGeometry("Biceps_brachii_L", [-0.35, 1.3, 0]));
  root.add(boxGeometry("Femur_L", [-0.12, 0.6, 0]));
  root.add(boxGeometry("Skin_body", [0, 1, 0], 0.5));
  root.add(boxGeometry("Unclassified_mesh", [0.5, 1, 0]));

  return root;
}

describe("parseAnatomy", () => {
  it("classifies meshes into skin, muscle, skeleton, and other layers", () => {
    const parsed = parseAnatomy(mockAnatomyScene());

    expect(parsed.skinMeshes).toHaveLength(1);
    expect(parsed.skinMeshes[0]?.name).toContain("Skin_body");

    expect(parsed.skeletonMeshes).toHaveLength(1);
    expect(parsed.skeletonMeshes[0]?.name).toContain("Femur_L");

    expect(parsed.muscleMeshes.length).toBeGreaterThanOrEqual(3);
    expect(parsed.otherMeshes).toHaveLength(1);

    const muscleIds = parsed.muscleMeshes
      .map((m) => m.muscleId)
      .filter((id): id is NonNullable<typeof id> => id !== null);
    expect(muscleIds).toContain("pectoralis_upper");
    expect(muscleIds).toContain("pectoralis_lower");
    expect(muscleIds).toContain("biceps_brachii");
  });

  it("detects head bounds for facial / cranial meshes", () => {
    const root = new THREE.Group();
    root.add(boxGeometry("Skull_cranium", [0, 1.7, 0], 0.18));
    root.add(boxGeometry("Mandible", [0, 1.55, 0.05], 0.1));
    root.add(boxGeometry("Pectoralis_major_L_clavicular", [0, 1.4, 0.15]));

    const parsed = parseAnatomy(root);
    expect(parsed.headBounds).not.toBeNull();
    expect(parsed.headBounds!.radius).toBeGreaterThan(0);
    expect(parsed.headBounds!.center.y).toBeGreaterThan(1.4);

    const pec = parsed.muscleMeshes.find((m) => m.muscleId === "pectoralis_upper");
    expect(pec).toBeDefined();
  });

  it("does not classify cranial / facial meshes as interactive muscles", () => {
    const root = new THREE.Group();
    root.add(boxGeometry("Masseter muscle", [0.1, 1.6, 0.05]));
    root.add(boxGeometry("Orbicularis oculi", [-0.05, 1.65, 0.06]));

    const parsed = parseAnatomy(root);
    const ids = parsed.muscleMeshes.map((m) => m.muscleId).filter(Boolean);
    expect(ids).toHaveLength(0);
    expect(parsed.headBounds).not.toBeNull();
  });

  it("computes muscle bounds and normalizes geometry into arena space", () => {
    const parsed = parseAnatomy(mockAnatomyScene());
    const bicepsBounds = parsed.muscleBounds.biceps_brachii;
    expect(bicepsBounds).toBeDefined();
    expect(bicepsBounds!.radius).toBeGreaterThan(0);

    const beforeY = parsed.muscleMeshes.find((m) => m.muscleId === "biceps_brachii")!.geometry
      .getAttribute("position")
      .array[1] as number;

    normalizeParsedAnatomy(parsed);

    const afterY = parsed.muscleMeshes.find((m) => m.muscleId === "biceps_brachii")!.geometry
      .getAttribute("position")
      .array[1] as number;

    expect(afterY).not.toBe(beforeY);
    expect(parsed.muscleBounds.biceps_brachii!.center.y).toBeGreaterThan(0);
  });
});
