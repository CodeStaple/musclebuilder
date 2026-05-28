"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";
import { useDemoMode } from "@/core/useDemoMode";
import { useIsAuthed } from "@/core/useIsAuthed";

type Suggestion = {
  date: string;
  split: string;
  rationale: string;
  confidence: number;
  reason_codes: string[];
  exercises: Array<{
    exercise_id: string;
    name: string;
    sets: number;
    reps: number;
    weight_kg: number;
    rpe: number;
  }>;
};

const DEMO: Suggestion = {
  date: new Date().toISOString().slice(0, 10),
  split: "push",
  rationale: "Demo — sign in for your real suggestion.",
  confidence: 0.7,
  reason_codes: ["first_time"],
  exercises: [
    { exercise_id: "barbell_bench_press", name: "Bench Press", sets: 4, reps: 8, weight_kg: 60, rpe: 8 },
    { exercise_id: "overhead_press", name: "OHP", sets: 3, reps: 8, weight_kg: 40, rpe: 8 },
  ],
};

export function TodaySuggestionCard({ compact }: { compact?: boolean }) {
  const isDemo = useDemoMode();
  const authed = useIsAuthed();
  const { data, isLoading } = useQuery({
    queryKey: ["schedule", "suggest-day"],
    queryFn: () => api<Suggestion>("/schedule/suggest-day"),
    enabled: !isDemo && authed,
    retry: false,
  });
  const s = isDemo || !authed ? DEMO : data;

  if (isLoading && !isDemo) {
    return <div className="h-24 animate-pulse rounded-xl bg-zinc-900" />;
  }
  if (!s) return null;

  if (s.split === "rest") {
    return (
      <div className={compact ? "rounded-xl border border-zinc-800 bg-zinc-900/80 p-3" : "rounded-xl border border-emerald-900/50 bg-emerald-950/30 p-4"}>
        <p className="text-xs font-medium uppercase text-emerald-400">Recovery day</p>
        <p className="mt-1 text-sm text-zinc-300">{s.rationale}</p>
      </div>
    );
  }

  const startHref = `/workouts/new?suggestion=${encodeURIComponent(JSON.stringify({ split: s.split, exercises: s.exercises }))}`;

  return (
    <div className={compact ? "rounded-xl border border-red-900/40 bg-red-950/20 p-3" : "rounded-xl border border-red-900/40 bg-red-950/20 p-4"}>
      <p className="text-xs font-medium uppercase text-red-400">Today · {s.split.replace("_", " ")}</p>
      <p className="mt-1 text-sm text-zinc-300">{s.rationale}</p>
      <p className="mt-2 text-xs text-zinc-500">{s.exercises.length} exercises ready</p>
      <Link
        href={startHref}
        onClick={() => track("suggestion_accepted", { split: s.split })}
        className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-500"
      >
        Start this workout
      </Link>
    </div>
  );
}
