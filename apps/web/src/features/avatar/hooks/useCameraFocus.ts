"use client";

import { useMemo } from "react";
import { useAppStore } from "@/core/store";
import { getGlobalMuscleBounds, getBoundsVersion } from "@/features/avatar/lib/anatomyParser";
import { getMuscleWorldPosition, MUSCLE_3D_LAYOUT, type MuscleId } from "@/features/avatar/model/muscles";

const DEFAULT_TARGET: [number, number, number] = [0, 1.35, 0];
const DEFAULT_CAMERA: [number, number, number] = [0, 1.4, 2.9];

/** Body axis used to compute which side of the figure to orbit to */
const BODY_AXIS = { x: 0, z: 0 };

/**
 * Compute a camera offset that orbits to the side of the body the muscle is on:
 * front muscles → camera in front; back muscles → camera behind; side muscles → camera at the side.
 */
function offsetForMuscle(centerX: number, centerZ: number, dist: number): { dx: number; dz: number } {
  const dx = centerX - BODY_AXIS.x;
  const dz = centerZ - BODY_AXIS.z;
  const len = Math.hypot(dx, dz);

  if (len < 0.04) {
    return { dx: 0, dz: dist };
  }

  const ux = dx / len;
  const uz = dz / len;
  return { dx: ux * dist, dz: uz * dist };
}

function focusFromBounds(center: { x: number; y: number; z: number }, radius: number) {
  const dist = 1.4 + radius * 2.2;
  const { dx, dz } = offsetForMuscle(center.x, center.z, dist);
  const target: [number, number, number] = [center.x, center.y, center.z];
  const camera: [number, number, number] = [
    center.x + dx,
    Math.max(0.4, center.y + radius * 0.35),
    center.z + dz,
  ];
  return { target, camera, maxDistance: Math.max(4.5, dist + 1.5) };
}

function focusFromProceduralLayout(muscle: MuscleId) {
  const layout = MUSCLE_3D_LAYOUT[muscle];
  const pos = getMuscleWorldPosition(muscle, "L");
  const radius = Math.max(layout.size[0], layout.size[1], layout.size[2]) * 0.5;
  const dist = 1.4 + layout.size[1];
  const { dx, dz } = offsetForMuscle(pos[0], pos[2], dist);
  return {
    target: pos as [number, number, number],
    camera: [pos[0] + dx, Math.max(0.4, pos[1] + radius * 0.35), pos[2] + dz] as [number, number, number],
    maxDistance: Math.max(4.5, dist + 1.5),
  };
}

function chestDefault(bounds: Partial<Record<MuscleId, { center: { x: number; y: number; z: number } }>>) {
  const pecUpper = bounds.pectoralis_upper?.center;
  const pecLower = bounds.pectoralis_lower?.center;
  if (pecUpper && pecLower) {
    const y = (pecUpper.y + pecLower.y) * 0.5;
    return {
      target: [0, y, 0] as [number, number, number],
      camera: [0, y + 0.05, 2.9] as [number, number, number],
      maxDistance: 4.5,
    };
  }
  return { target: DEFAULT_TARGET, camera: DEFAULT_CAMERA, maxDistance: 4.5 };
}

export function useCameraFocus() {
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const realisticMode = useAppStore((s) => s.realisticMode);
  const boundsVersion = getBoundsVersion();

  return useMemo(() => {
    const bounds = realisticMode ? getGlobalMuscleBounds() : {};

    if (!selectedMuscle) {
      return chestDefault(bounds);
    }

    const realBounds = bounds[selectedMuscle];
    if (realBounds) {
      return focusFromBounds(realBounds.center, realBounds.radius);
    }

    return focusFromProceduralLayout(selectedMuscle);
  }, [selectedMuscle, realisticMode, boundsVersion]);
}

export function getMuscleFocus(muscle: MuscleId) {
  const realBounds = getGlobalMuscleBounds()[muscle];
  if (realBounds) {
    return focusFromBounds(realBounds.center, realBounds.radius);
  }
  return focusFromProceduralLayout(muscle);
}
