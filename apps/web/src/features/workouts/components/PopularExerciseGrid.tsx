"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Stagger, fadeUpVariants, motion } from "@/components/motion";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { POPULAR_EXERCISES, toDisplayExercise, type DisplayExercise, type RawExercise } from "../lib/exerciseDisplay";
import { muscleGroupVisual } from "../lib/muscleGroupVisual";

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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">{heading}</h2>
        <button type="button" onClick={onMore} className="text-xs font-medium text-red-400 hover:text-red-300">
          Browse all
        </button>
      </div>
      <Stagger className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {list.map((ex) => {
          const v = muscleGroupVisual(ex.muscle_group);
          const Icon = v.Icon;
          return (
            <motion.button
              key={ex.id}
              type="button"
              onClick={() => onPick(ex)}
              variants={fadeUpVariants}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              className="group flex w-full items-center gap-3 rounded-2xl border border-border bg-surface/60 p-3 text-left transition-colors hover:border-border-strong hover:bg-surface hover:shadow-lg hover:shadow-black/40"
            >
              <div
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${v.gradient}`}
              >
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_60%)]" />
                <Icon className="relative h-6 w-6 text-foreground drop-shadow" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{ex.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {ex.muscles.slice(0, 2).join(" · ") || v.label}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium capitalize text-muted">
                    {ex.equipment}
                  </span>
                  <span className="font-mono text-[10px] text-subtle">
                    {ex.defaults.sets}×{ex.defaults.reps}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-faint transition-colors group-hover:text-red-400" />
            </motion.button>
          );
        })}
      </Stagger>
    </div>
  );
}
