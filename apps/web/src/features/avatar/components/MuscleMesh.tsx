"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useSfx } from "../hooks/useSfx";
import { sparkBus } from "../lib/sparkBus";
import { heatToHex, type Muscle3DLayout, type MuscleId } from "../model/muscles";

interface MuscleMeshProps {
  muscleId: MuscleId;
  layout: Muscle3DLayout;
  side?: "L" | "R" | "C";
}

function MuscleGeometry({ shape, size }: { shape: Muscle3DLayout["shape"]; size: [number, number, number] }) {
  const [w, h, d] = size;
  if (shape === "sphere") return <sphereGeometry args={[Math.max(w, h, d) * 0.5, 32, 32]} />;
  if (shape === "box") {
    // Use a high-segment box that's been bevelled-feeling via wider segments
    return <boxGeometry args={[w, h, d, 6, 8, 4]} />;
  }
  return <capsuleGeometry args={[w * 0.5, Math.max(h - w, 0.05), 16, 32]} />;
}

export function MuscleMesh({ muscleId, layout, side = "C" }: MuscleMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const { heatmap } = useHeatmapValues();
  const palette = useAppStore((s) => s.palette);
  const xray = useAppStore((s) => s.xrayEnabled);
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  const setHoveredMuscle = useAppStore((s) => s.setHoveredMuscle);
  const addFloatingDamage = useAppStore((s) => s.addFloatingDamage);
  const { click, hover } = useSfx();

  const heat = heatmap[muscleId]?.heat ?? 0;
  const emissive = heatToHex(heat, palette);
  const isSelected = selectedMuscle === muscleId;
  const xSign = side === "R" ? -1 : 1;
  const pos: [number, number, number] = [
    layout.mirror ? layout.position[0] * xSign : layout.position[0],
    layout.position[1],
    layout.position[2],
  ];

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = heat > 0.3 ? Math.sin(t * 4) * 0.18 * heat : 0;
    const base = 0.25 + heat * 1.1;
    const mat = meshRef.current?.material;
    if (mat && "emissiveIntensity" in mat) {
      (mat as { emissiveIntensity: number }).emissiveIntensity = base + pulse;
    }
    if (groupRef.current) {
      const targetScale = hovered || isSelected ? 1.05 : 1;
      const cur = groupRef.current.scale.x;
      const next = cur + (targetScale - cur) * 0.15;
      groupRef.current.scale.set(next, next, next);
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setSelectedMuscle(muscleId);
    click();
    sparkBus.spawn(pos, emissive);
    addFloatingDamage(muscleId, heat);
  };

  // Base muscle color: deep flesh red so the emissive heat looks like blood flow
  const baseColor = xray ? "#1e293b" : "#5a1a1a";
  // Sub-emissive tint always present at very low value so muscles are visible even when cold
  const restEmissive = "#3a0e0e";

  return (
    <group ref={groupRef} position={pos} rotation={layout.rotation}>
      <mesh
        ref={meshRef}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!hovered) hover();
          setHovered(true);
          setHoveredMuscle(muscleId);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          setHoveredMuscle(null);
          document.body.style.cursor = "auto";
        }}
        castShadow
      >
        <MuscleGeometry shape={layout.shape} size={layout.size} />
        <meshPhysicalMaterial
          color={baseColor}
          emissive={heat > 0.05 ? emissive : restEmissive}
          emissiveIntensity={0.25 + heat * 1.1}
          metalness={0.1}
          roughness={0.55}
          sheen={0.4}
          sheenColor={"#ff8a6a"}
          sheenRoughness={0.5}
          clearcoat={0.25}
          clearcoatRoughness={0.45}
          transparent={xray}
          opacity={xray ? 0.85 : 1}
        />
        {isSelected && <Outlines thickness={0.015} color="#ffffff" />}
      </mesh>
    </group>
  );
}
