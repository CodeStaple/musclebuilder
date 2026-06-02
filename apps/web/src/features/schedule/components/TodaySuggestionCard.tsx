"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Flame, Leaf } from "lucide-react";
import { motion } from "@/components/motion";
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
    return <div className="h-24 animate-pulse rounded-xl bg-surface" />;
  }
  if (!s) return null;

  if (s.split === "rest") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-2xl border border-emerald-900/50 bg-gradient-to-br from-emerald-950/40 to-background p-4"
      >
        <Leaf className="absolute -right-3 -top-3 h-20 w-20 text-emerald-500/10" />
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Leaf className="h-3.5 w-3.5" /> Recovery day
        </p>
        <p className="mt-1.5 text-sm text-muted">{s.rationale}</p>
      </motion.div>
    );
  }

  const splitLabel = s.split.replace("_", " ");
  const startHref = `/workouts/new?suggestion=${encodeURIComponent(JSON.stringify({ split: s.split, exercises: s.exercises }))}`;

  if (compact) {
    return (
      <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
        <Link
          href={startHref}
          onClick={() => track("suggestion_accepted", { split: s.split })}
          className="group flex items-center justify-between gap-3 rounded-xl border border-red-900/40 bg-red-950/20 p-3 transition-colors hover:border-red-700/60"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-red-400">Today · {splitLabel}</p>
            <p className="mt-0.5 truncate text-sm text-muted">{s.exercises.length} exercises ready</p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-red-400 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={startHref}
        onClick={() => track("suggestion_accepted", { split: s.split })}
        className="group relative block overflow-hidden rounded-2xl border border-red-900/40 shadow-lg shadow-black/30"
      >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/workout-hero.png"
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-700 ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/30" />
      <div className="relative flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            <Flame className="h-3 w-3" /> Today · {splitLabel}
          </span>
          <h3 className="mt-2.5 text-2xl font-bold capitalize text-foreground">{splitLabel} day</h3>
          <p className="mt-0.5 truncate text-sm text-muted">{s.rationale}</p>
          <p className="mt-1 text-xs text-muted">
            {s.exercises.length} exercises · {Math.round(s.confidence * 100)}% match
          </p>
        </div>
        <span className="hidden shrink-0 items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-red-900/40 transition-colors group-hover:bg-red-500 sm:inline-flex">
          Start <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
        <div className="relative px-5 pb-5 sm:hidden">
          <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white">
            Start this workout <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
