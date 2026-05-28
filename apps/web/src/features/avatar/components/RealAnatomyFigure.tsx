"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bvh, useGLTF } from "@react-three/drei";
import type { Group } from "three";
import * as THREE from "three";
import { useAppStore } from "@/core/store";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { ANATOMY_URL } from "../lib/anatomyAsset";
import {
  normalizeParsedAnatomy,
  parseAnatomy,
  setGlobalMuscleBounds,
} from "../lib/anatomyParser";
import type { TaggedMesh } from "../lib/anatomyParser";
import { DroneHead } from "./DroneHead";
import { HeatPulseDriver } from "./HeatPulseDriver";
import {
  createBoneMaterial,
  createGenericMuscleMaterial,
  createSkinMaterial,
  InteractiveMuscleMesh,
  StaticLayerMesh,
} from "./InteractiveMuscleMesh";

const DRACO_DECODER = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

function LayerMeshes({
  items,
  visible,
  renderMuscle,
  skinMat,
  boneMat,
  genericMuscleMat,
}: {
  items: TaggedMesh[];
  visible: boolean;
  renderMuscle: (t: TaggedMesh) => React.ReactNode;
  skinMat: THREE.Material;
  boneMat: THREE.Material;
  genericMuscleMat: THREE.Material;
}) {
  if (!visible) return null;

  return (
    <group>
      {items.map((t, i) => {
        if (t.layer === "muscle" && t.muscleId) return renderMuscle(t);
        if (t.layer === "skin")
          return (
            <StaticLayerMesh key={`${t.name}-${i}`} geometry={t.geometry} material={skinMat} name={t.name} />
          );
        if (t.layer === "skeleton")
          return (
            <StaticLayerMesh key={`${t.name}-${i}`} geometry={t.geometry} material={boneMat} name={t.name} />
          );
        if (t.layer === "muscle")
          return (
            <StaticLayerMesh
              key={`${t.name}-${i}`}
              geometry={t.geometry}
              material={genericMuscleMat}
              name={t.name}
            />
          );
        return null;
      })}
    </group>
  );
}

export function RealAnatomyFigure() {
  const { scene } = useGLTF(ANATOMY_URL, DRACO_DECODER);
  const rootRef = useRef<Group>(null);
  const reduced = useReducedMotion();
  const showSkin = useAppStore((s) => s.showSkin);
  const showMuscle = useAppStore((s) => s.showMuscle);
  const showSkeleton = useAppStore((s) => s.showSkeleton);
  const skinOpacity = useAppStore((s) => s.skinOpacity);
  const xrayEnabled = useAppStore((s) => s.xrayEnabled);
  const setRealisticMode = useAppStore((s) => s.setRealisticMode);

  const skinMat = useMemo(
    () => createSkinMaterial(skinOpacity, xrayEnabled),
    [skinOpacity, xrayEnabled],
  );
  const boneMat = useMemo(() => createBoneMaterial(xrayEnabled), [xrayEnabled]);
  const genericMuscleMat = useMemo(() => createGenericMuscleMaterial(), []);

  const parsed = useMemo(() => {
    const clone = scene.clone(true);
    const result = parseAnatomy(clone);
    if (result.muscleMeshes.length === 0) {
      throw new Error("No muscle meshes found in anatomy GLB — check mesh naming (see docs/anatomy-assets.md)");
    }
    normalizeParsedAnatomy(result);
    return result;
  }, [scene]);

  useEffect(() => {
    setGlobalMuscleBounds(parsed.muscleBounds);
    setRealisticMode(true);
    return () => {
      setGlobalMuscleBounds({});
      setRealisticMode(false);
    };
  }, [parsed, setRealisticMode]);

  useFrame(({ clock }) => {
    if (reduced || !rootRef.current) return;
    const breath = 1 + Math.sin(clock.getElapsedTime() * 1.3) * 0.012;
    rootRef.current.scale.setScalar(breath);
  });

  const renderMuscle = (t: TaggedMesh) => {
    if (!t.muscleId) return null;
    return (
      <InteractiveMuscleMesh
        key={`${t.muscleId}-${t.name}`}
        geometry={t.geometry}
        muscleId={t.muscleId}
        name={t.name}
      />
    );
  };

  const headCenter: [number, number, number] = parsed.headBounds
    ? [parsed.headBounds.center.x, parsed.headBounds.center.y, parsed.headBounds.center.z]
    : [0, 1.62, 0];
  const headRadius = parsed.headBounds?.radius ?? 0.115;

  return (
    <group ref={rootRef}>
      <HeatPulseDriver />
      <Bvh firstHitOnly>
        <group>
          <LayerMeshes
            items={parsed.skeletonMeshes}
            visible={showSkeleton}
            renderMuscle={renderMuscle}
            skinMat={skinMat}
            boneMat={boneMat}
            genericMuscleMat={genericMuscleMat}
          />
          <LayerMeshes
            items={parsed.muscleMeshes}
            visible={showMuscle}
            renderMuscle={renderMuscle}
            skinMat={skinMat}
            boneMat={boneMat}
            genericMuscleMat={genericMuscleMat}
          />
          <LayerMeshes
            items={parsed.skinMeshes}
            visible={showSkin}
            renderMuscle={renderMuscle}
            skinMat={skinMat}
            boneMat={boneMat}
            genericMuscleMat={genericMuscleMat}
          />
        </group>
      </Bvh>
      <DroneHead center={headCenter} radius={headRadius} visorGlow={!xrayEnabled} />
    </group>
  );
}

useGLTF.preload(ANATOMY_URL, DRACO_DECODER);
