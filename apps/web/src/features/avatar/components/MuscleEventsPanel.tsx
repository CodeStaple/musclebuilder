"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { DEMO_MUSCLE_EVENTS, getMuscleLabel } from "../model/muscles";

interface PanelProps {
  muscle: string;
}

export function MuscleEventsPanel({ muscle }: PanelProps) {
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  const { isDemo } = useHeatmapValues();
  const authed = useIsAuthed();
  const label = getMuscleLabel(muscle);

  const { data: events } = useQuery({
    queryKey: ["muscle-events", muscle, isDemo],
    queryFn: async () => {
      if (isDemo || !authed) {
        return DEMO_MUSCLE_EVENTS[muscle] ?? [];
      }
      try {
        return await api<Array<{ timestamp: string; exercise: string; contribution: number }>>(
          `/heatmap/${muscle}/events`,
        );
      } catch {
        return DEMO_MUSCLE_EVENTS[muscle] ?? [];
      }
    },
  });

  return (
    <div className="absolute bottom-0 left-0 right-0 max-h-48 overflow-y-auto rounded-t-xl border border-border-strong bg-surface/95 p-4 backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold capitalize text-foreground">{label}</h3>
        <button
          type="button"
          onClick={() => setSelectedMuscle(null)}
          className="rounded p-1 text-muted hover:bg-surface-2 hover:text-foreground"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <p className="mb-2 text-xs text-subtle">Events that raised heat on this muscle (decay model ~36h)</p>
      <ul className="space-y-1.5">
        {(events ?? []).slice(0, 8).map((e, i) => (
          <li key={i} className="flex justify-between text-sm">
            <span className="text-muted">{e.exercise}</span>
            <span className="font-mono text-red-400">+{e.contribution?.toFixed(2)}</span>
          </li>
        ))}
        {(!events || events.length === 0) && (
          <li className="text-sm text-subtle">
            No recent stimulus —{" "}
            <Link href="/workouts/new" className="text-red-400 hover:underline">
              log a workout
            </Link>{" "}
            targeting this muscle.
          </li>
        )}
      </ul>
    </div>
  );
}
