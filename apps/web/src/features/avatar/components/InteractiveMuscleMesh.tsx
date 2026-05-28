"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useThree } from "@react-three/fiber";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useSfx } from "../hooks/useSfx";
import { sparkBus } from "../lib/sparkBus";
import { heatToHex, type MuscleId } from "../model/muscles";
import { getMuscleMaterial } from "./HeatPulseDriver";

interface InteractiveMuscleMeshProps {
  geometry: THREE.BufferGeometry;
  muscleId: MuscleId;
  name: string;
}

export function InteractiveMuscleMesh({ geometry, muscleId, name }: InteractiveMuscleMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const lastHover = useRef<MuscleId | null>(null);
  const { heatmap } = useHeatmapValues();
  const { camera, size } = useThree();
  const palette = useAppStore((s) => s.palette);
  const xrayEnabled = useAppStore((s) => s.xrayEnabled);
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const hoveredMuscle = useAppStore((s) => s.hoveredMuscle);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  const setHoveredMuscle = useAppStore((s) => s.setHoveredMuscle);
  const addFloatingDamage = useAppStore((s) => s.addFloatingDamage);
  const { click, hover } = useSfx();

  const heat = heatmap[muscleId]?.heat ?? 0;
  const emissiveHex = heatToHex(heat, palette);
  const isSelected = selectedMuscle === muscleId;
  const isHovered = hoveredMuscle === muscleId;

  const material = useMemo(
    () => getMuscleMaterial(muscleId, heat, palette, xrayEnabled),
    [muscleId, heat, palette, xrayEnabled],
  );

  useEffect(() => () => {
    document.body.style.cursor = "auto";
  }, []);

  const projectToScreen = (world: THREE.Vector3) => {
    const v = world.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * size.width,
      y: (-v.y * 0.5 + 0.5) * size.height,
    };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setSelectedMuscle(muscleId);
    click();
    const pos = meshRef.current?.getWorldPosition(new THREE.Vector3());
    if (pos) {
      sparkBus.spawn([pos.x, pos.y, pos.z], emissiveHex);
      addFloatingDamage(muscleId, heat, projectToScreen(pos));
    } else {
      addFloatingDamage(muscleId, heat);
    }
  };

  const scale = isSelected ? 1.05 : isHovered ? 1.03 : 1;

  return (
    <group ref={groupRef} scale={scale}>
      <mesh
        ref={meshRef}
        geometry={geometry}
        material={material}
        castShadow
        name={name}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (lastHover.current !== muscleId) {
            hover();
            lastHover.current = muscleId;
          }
          setHoveredMuscle(muscleId);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          if (lastHover.current === muscleId) lastHover.current = null;
          setHoveredMuscle(null);
          document.body.style.cursor = "auto";
        }}
      >
        {isSelected && <Outlines thickness={0.008} color="#ffffff" />}
      </mesh>
    </group>
  );
}

export function StaticLayerMesh({
  geometry,
  material,
  name,
  castShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  name: string;
  castShadow?: boolean;
}) {
  return <mesh geometry={geometry} material={material} castShadow={castShadow} name={name} />;
}

export function createSkinMaterial(opacity: number, xray = false): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: xray ? "#0a1929" : "#c4785a",
    roughness: 0.62,
    metalness: 0,
    transparent: true,
    opacity: xray ? 0.22 : opacity,
    depthWrite: false,
    sheen: 0.7,
    sheenColor: new THREE.Color(xray ? "#22d3ee" : "#e8a88c"),
    sheenRoughness: 0.65,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    side: THREE.DoubleSide,
  });
}

export function createBoneMaterial(xray = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: xray ? "#e8f4ff" : "#f5ecd7",
    roughness: 0.55,
    metalness: 0.05,
    emissive: xray ? "#0a3040" : "#1a1510",
    emissiveIntensity: xray ? 0.2 : 0.08,
  });
}

export function createGenericMuscleMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: "#3a0c0c",
    emissive: "#2a0808",
    emissiveIntensity: 0.15,
    roughness: 0.55,
    metalness: 0.08,
    sheen: 0.4,
    sheenColor: new THREE.Color("#aa4444"),
  });
}
