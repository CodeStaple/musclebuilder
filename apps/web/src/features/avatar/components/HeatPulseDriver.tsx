"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useAppStore } from "@/core/store";
import { heatToHex, type MuscleId } from "../model/muscles";

const REST_EMISSIVE = "#2a0808";
export const muscleMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();

export function getMuscleMaterialKey(muscleId: MuscleId, heat: number, palette: string, bucket = 0.05) {
  return `${muscleId}-${palette}-${Math.round(heat / bucket) * bucket}`;
}

export function getMuscleMaterial(
  muscleId: MuscleId,
  heat: number,
  palette: "viridis" | "ryb",
  xray = false,
  bucket = 0.05,
): THREE.MeshPhysicalMaterial {
  const key = `${getMuscleMaterialKey(muscleId, heat, palette, bucket)}${xray ? "-xray" : ""}`;
  let mat = muscleMaterialCache.get(key);
  if (!mat) {
    const h = Math.round(heat / bucket) * bucket;
    mat = new THREE.MeshPhysicalMaterial({
      color: xray ? "#1a3040" : "#4a1212",
      emissive: h > 0.05 ? new THREE.Color(heatToHex(h, palette)) : new THREE.Color(xray ? "#0a2030" : REST_EMISSIVE),
      emissiveIntensity: xray ? 0.12 + h * 0.4 : 0.16 + h * 0.5,
      metalness: 0.08,
      roughness: 0.52,
      transparent: xray,
      opacity: xray ? 0.55 : 1,
      sheen: 0.55,
      sheenColor: new THREE.Color(xray ? "#22d3ee" : "#ff6b4a"),
      sheenRoughness: 0.45,
      clearcoat: 0.2,
      clearcoatRoughness: 0.4,
    });
    muscleMaterialCache.set(key, mat);
  }
  return mat;
}

/** Single useFrame driver for all hot muscle materials */
export function HeatPulseDriver() {
  const { heatmap } = useHeatmapValues();
  const palette = useAppStore((s) => s.palette);
  const xrayEnabled = useAppStore((s) => s.xrayEnabled);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (const [muscleId, data] of Object.entries(heatmap)) {
      const heat = data.heat;
      if (heat <= 0.3) continue;
      for (const xray of xrayEnabled ? [true, false] : [false]) {
        const key = `${getMuscleMaterialKey(muscleId as MuscleId, heat, palette)}${xray ? "-xray" : ""}`;
        const mat = muscleMaterialCache.get(key);
        if (!mat) continue;
        const pulse = Math.sin(t * 4) * 0.08 * heat;
        const base = xray ? 0.12 + heat * 0.4 : 0.16 + heat * 0.5;
        mat.emissiveIntensity = base + pulse;
        if (heat > 0.05) mat.emissive.set(heatToHex(heat, palette));
      }
    }
  });

  return null;
}
