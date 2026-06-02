"use client";

import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { MUSCLE_GROUPS, getMuscleLabel } from "../model/muscles";

export function MuscleListA11y() {
  const { heatmap } = useHeatmapValues();
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);

  return (
    <div
      className="sr-only focus-within:not-sr-only border-t border-border p-2"
      role="list"
      aria-label="Muscle groups"
    >
      {MUSCLE_GROUPS.map((m) => (
        <button
          key={m}
          type="button"
          role="listitem"
          className="block w-full rounded px-2 py-1 text-left text-xs text-muted hover:bg-surface-2"
          onClick={() => setSelectedMuscle(m)}
        >
          {getMuscleLabel(m)} — heat {(heatmap?.[m]?.heat ?? 0).toFixed(2)}
        </button>
      ))}
    </div>
  );
}
