"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dumbbell } from "lucide-react";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { POPULAR_EXERCISES, toDisplayExercise, type DisplayExercise, type RawExercise } from "../lib/exerciseDisplay";

type Props = {
  onPick: (exercise: DisplayExercise) => void;
  onMore: () => void;
  limit?: number;
};

export function PopularExerciseGrid({ onPick, onMore, limit = 8 }: Props) {
  const authed = useIsAuthed();
  const { data: recents } = useQuery({
    queryKey: ["exercises-recents"],
    queryFn: () => api<RawExercise[]>("/exercises/recents"),
    enabled: authed,
    staleTime: 60_000,
  });

  const list = useMemo<DisplayExercise[]>(() => {
    const recentDisplay = (recents ?? []).map(toDisplayExercise);
    if (recentDisplay.length >= 4) return recentDisplay.slice(0, limit);
    const popularFiltered = POPULAR_EXERCISES.filter(
      (p) => !recentDisplay.some((r) => r.id === p.id),
    );
    return [...recentDisplay, ...popularFiltered].slice(0, limit);
  }, [recents, limit]);

  const heading = (recents?.length ?? 0) > 0 ? "Continue where you left off" : "Quick start";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-zinc-300">{heading}</h2>
        <button type="button" onClick={onMore} className="text-xs text-red-400 hover:underline">
          Browse all
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => onPick(ex)}
            className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-left hover:border-red-800 hover:bg-zinc-900"
          >
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 shrink-0 text-zinc-500" />
              <p className="truncate text-sm font-medium text-white">{ex.name}</p>
            </div>
            <p className="mt-1 truncate text-xs text-zinc-500">
              {ex.muscles.slice(0, 2).join(" · ") || ex.muscle_group} · {ex.equipment}
            </p>
            <p className="mt-1 font-mono text-[11px] text-zinc-600">
              {ex.defaults.sets}×{ex.defaults.reps} @ RPE {ex.defaults.rpe}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
