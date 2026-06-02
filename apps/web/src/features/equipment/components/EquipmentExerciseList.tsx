"use client";

import Link from "next/link";
import { ChevronRight, Flame, PlayCircle, Snowflake } from "lucide-react";
import { getExerciseMedia } from "@/features/workouts/lib/exerciseMedia";

type RankedExercise = {
  exercise_id: string;
  name: string;
  score: number;
  freshness: number;
  is_compound: boolean;
  days_since_last: number | null;
  last_session: {
    weight_kg: number;
    reps: number;
    rpe: number | null;
    date: string | null;
  } | null;
  personal_best: {
    estimated_1rm: number;
  } | null;
  prescription: {
    sets: number;
    reps: number;
    weight_kg: number;
  };
  primary_muscles: string[];
};

type Props = {
  ranked: RankedExercise[];
  onPreview: (ex: { id: string; name: string; muscles: string[] }) => void;
};

const labelize = (id: string) =>
  id.replace(/_/g, " ").replace(/\b(\w)/g, (c) => c.toUpperCase());

export function EquipmentExerciseList({ ranked, onPreview }: Props) {
  if (ranked.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
        No curated exercises for this equipment yet.
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {ranked.map((ex, idx) => {
        const fresh = ex.freshness;
        const isPick = idx === 0;
        const FreshIcon = fresh >= 0.6 ? Flame : Snowflake;
        const freshColor = fresh >= 0.65 ? "text-emerald-400" : fresh >= 0.4 ? "text-amber-400" : "text-red-400";
        return (
          <li
            key={ex.exercise_id}
            className={`group relative rounded-xl border ${
              isPick ? "border-red-900/50 bg-red-950/10" : "border-border bg-surface/60"
            } transition hover:border-red-800`}
          >
            <Link
              href={`/workouts/new?exercise=${encodeURIComponent(ex.exercise_id)}`}
              className="flex items-stretch gap-3 p-3"
            >
              <div className="flex w-7 shrink-0 flex-col items-center justify-center">
                <span className={`font-mono text-xs ${isPick ? "text-red-400" : "text-subtle"}`}>
                  #{idx + 1}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-medium text-foreground">{ex.name}</p>
                  {ex.is_compound && (
                    <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted">
                      Compound
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-subtle">
                  {ex.primary_muscles.slice(0, 3).map(labelize).join(" · ") || "—"}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
                  <span className="font-mono text-muted">
                    {ex.prescription.sets}×{ex.prescription.reps} @ {ex.prescription.weight_kg}kg
                  </span>
                  {ex.last_session && (
                    <span className="text-subtle">
                      last: {ex.last_session.reps}×{ex.last_session.weight_kg}kg
                    </span>
                  )}
                  {ex.personal_best && (
                    <span className="text-subtle">
                      1RM ≈ {ex.personal_best.estimated_1rm}kg
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <FreshIcon className={`h-3.5 w-3.5 ${freshColor}`} />
                  <span className={`font-mono text-[11px] ${freshColor}`}>
                    {Math.round(fresh * 100)}%
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-faint" />
              </div>
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onPreview({
                  id: ex.exercise_id,
                  name: ex.name,
                  muscles: ex.primary_muscles.map(labelize),
                });
              }}
              className="absolute right-12 top-3 rounded-lg bg-surface-2/80 p-1.5 text-muted opacity-0 ring-1 ring-border-strong transition group-hover:opacity-100 hover:bg-surface-2"
              aria-label={getExerciseMedia(ex.exercise_id)?.youtubeId ? "Watch demo" : "Find demo"}
              title={getExerciseMedia(ex.exercise_id)?.youtubeId ? "Watch demo" : "Search YouTube"}
            >
              <PlayCircle className="h-3.5 w-3.5" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
