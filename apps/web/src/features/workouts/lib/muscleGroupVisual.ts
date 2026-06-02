import { Activity, Dumbbell, Flame, Footprints, Target, Zap, type LucideIcon } from "lucide-react";
import type { MuscleGroup } from "./exerciseDisplay";

/** Color identity + icon per muscle group, used for the visual exercise tiles. */
export const MUSCLE_GROUP_VISUAL: Record<MuscleGroup, { gradient: string; Icon: LucideIcon; label: string }> = {
  chest: { gradient: "from-rose-500 to-red-700", Icon: Dumbbell, label: "Chest" },
  back: { gradient: "from-sky-500 to-blue-700", Icon: Activity, label: "Back" },
  legs: { gradient: "from-amber-500 to-orange-700", Icon: Footprints, label: "Legs" },
  shoulders: { gradient: "from-violet-500 to-purple-700", Icon: Zap, label: "Shoulders" },
  arms: { gradient: "from-emerald-500 to-green-700", Icon: Flame, label: "Arms" },
  core: { gradient: "from-cyan-500 to-teal-700", Icon: Target, label: "Core" },
  other: { gradient: "from-zinc-600 to-zinc-800", Icon: Dumbbell, label: "Full body" },
};

export function muscleGroupVisual(group: MuscleGroup) {
  return MUSCLE_GROUP_VISUAL[group] ?? MUSCLE_GROUP_VISUAL.other;
}
