"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Dumbbell, MessageCircle, PlayCircle, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { GlassPanel } from "@/components/GlassPanel";
import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useIsMobileArena } from "../hooks/useIsMobileArena";
import { useSfx } from "../hooks/useSfx";
import { useReducedMotion } from "../hooks/useReducedMotion";
import {
  DEMO_HEATMAP,
  DEMO_MUSCLE_EVENTS,
  getMuscleLabel,
  heatToHex,
  type MuscleId,
} from "../model/muscles";
import { coachRecommendation, muscleProgress, muscleStatus, recoveryHours } from "../lib/muscleCoach";
import { cn } from "@/lib/utils";

/** The public marketing embed (/embed/*) has no AI drawer or in-app router. */
function isShowcase() {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/embed");
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg bg-surface/70 px-2.5 py-2 ring-1 ring-border">
      <p className="text-[10px] uppercase tracking-wider text-subtle">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 0.01);
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 100 - (v / max) * 100;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 100" className="h-12 w-full" preserveAspectRatio="none">
      <polyline fill="none" stroke="#f97316" strokeWidth="3" points={points} />
    </svg>
  );
}

function StatBody({
  muscle,
  onClose,
}: {
  muscle: MuscleId;
  onClose: () => void;
}) {
  const palette = useAppStore((s) => s.palette);
  const openDemo = useAppStore((s) => s.openDemo);
  const openCoachWith = useAppStore((s) => s.openCoachWith);
  const router = useRouter();
  const { heatmap, isDemo } = useHeatmapValues();
  const authed = useIsAuthed();
  const { levelUp } = useSfx();

  const heat = heatmap[muscle]?.heat ?? 0;
  const recovery = 1 - heat;
  const label = getMuscleLabel(muscle);

  const { data: muscleExercises } = useQuery({
    queryKey: ["exercise-for-muscle", muscle],
    enabled: !!muscle && !isDemo && authed,
    queryFn: () => api<Array<{ id: string; name: string }>>(`/exercises?muscle=${encodeURIComponent(muscle)}&limit=1`),
    staleTime: 300_000,
  });
  const topExerciseId = muscleExercises?.[0]?.id;

  const { data: events } = useQuery({
    queryKey: ["muscle-events", muscle, isDemo],
    enabled: !!muscle,
    queryFn: async () => {
      if (isDemo || !authed) return DEMO_MUSCLE_EVENTS[muscle] ?? [];
      try {
        return await api<Array<{ timestamp: string; exercise: string; contribution: number }>>(
          `/heatmap/${muscle}/events`,
        );
      } catch {
        return DEMO_MUSCLE_EVENTS[muscle] ?? [];
      }
    },
  });

  const { data: predictedRaw } = useQuery({
    queryKey: ["heatmap", "predicted", palette, isDemo],
    queryFn: async () => {
      if (isDemo || !authed) return DEMO_HEATMAP;
      try {
        return await api<Record<string, number>>("/heatmap/predicted");
      } catch {
        return DEMO_HEATMAP;
      }
    },
  });

  const predictedHeat = predictedRaw?.[muscle] ?? heat * 0.65;
  const predictedValues = [heat, heat * 0.94, heat * 0.88, (heat + predictedHeat) / 2, predictedHeat, predictedHeat * 0.95];

  const showcase = isShowcase();
  const status = muscleStatus(heat);
  const progress = muscleProgress(muscle, heat, events);
  const coach = coachRecommendation(muscle, heat);
  const hrs = recoveryHours(heat);
  const trendLabel = progress.trend === "up" ? "Rising" : progress.trend === "down" ? "Easing" : "Steady";
  const trendColor = progress.trend === "up" ? "#f97316" : progress.trend === "down" ? "#34d399" : "#a1a1aa";

  const playedLevelUp = useRef(false);
  useEffect(() => {
    if (recovery >= 0.95 && !playedLevelUp.current) {
      playedLevelUp.current = true;
      levelUp();
    }
    if (recovery < 0.95) playedLevelUp.current = false;
  }, [recovery, levelUp]);

  return (
    <>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-subtle">Muscle stats</p>
          <h3 className="truncate text-lg font-bold text-foreground">{label}</h3>
          <span
            className="mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: `${status.color}22`, color: status.color }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.color }} />
            {status.label}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Recovery bar */}
      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>Recovery</span>
          <span className="font-mono text-emerald-400">{(recovery * 100).toFixed(0)}%</span>
        </div>
        <div className="relative h-3 overflow-hidden rounded-full bg-surface-2">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ backgroundColor: heatToHex(heat, palette) }}
            initial={{ width: 0 }}
            animate={{ width: `${recovery * 100}%` }}
            transition={{ duration: 0.6 }}
          />
        </div>
        <p className="mt-1 text-xs text-subtle">
          {heat >= 0.4 ? `~${hrs}h to fully fresh` : "Recovered & ready"}
        </p>
      </div>

      {/* Granular progress metadata */}
      <div className="mb-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        <Metric label="Heat" value={heat.toFixed(2)} accent={heatToHex(heat, palette)} />
        <Metric label="Predicted 24h" value={`${(predictedHeat * 100).toFixed(0)}%`} />
        <Metric label="Trend" value={trendLabel} accent={trendColor} />
        <Metric label="Weekly sets" value={`${progress.weeklySets}`} />
        <Metric label="Last trained" value={progress.lastTrained ?? "—"} />
        <Metric label="Recovery" value={`${(recovery * 100).toFixed(0)}%`} accent="#34d399" />
      </div>

      {/* AI coach — deterministic next steps for this muscle */}
      <div className="mb-4 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.06] p-3">
        <div className="mb-1.5 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">AI coach · next steps</p>
        </div>
        <p className="text-sm font-semibold text-foreground">{coach.headline}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{coach.detail}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "rounded-md px-2 py-1 text-[11px] font-medium",
              coach.trainable ? "bg-red-600/20 text-red-300" : "bg-surface-2 text-muted",
            )}
          >
            {coach.prescription}
          </span>
          <span className="text-[11px] text-muted">{coach.cue}</span>
        </div>
      </div>

      {/* Predicted heat trajectory */}
      <div className="mb-4">
        <p className="mb-1 text-xs font-medium text-muted">
          Predicted heat (24h) · est. {(predictedHeat * 100).toFixed(0)}%
        </p>
        <Sparkline values={predictedValues} />
      </div>

      {/* Recent stimulus */}
      <div className="mb-4">
        <p className="mb-2 text-xs font-medium text-muted">Recent stimulus</p>
        <ul className="space-y-2">
          {(events ?? []).slice(0, 3).map((e) => (
            <li
              key={`${e.timestamp}-${e.exercise}`}
              className="flex items-center justify-between rounded-lg bg-surface/80 px-2 py-1.5 text-sm"
            >
              <span className="truncate text-muted">{e.exercise}</span>
              <span className="font-mono text-red-400">+{e.contribution?.toFixed(2)}</span>
            </li>
          ))}
          {(!events || events.length === 0) && (
            <li className="text-xs text-subtle">No recent stimulus logged.</li>
          )}
        </ul>
      </div>

      {/* Actions — deep-link to the app from the public showcase, full controls in-app */}
      {showcase ? (
        <a
          href={`/workouts/new?muscle=${muscle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
        >
          <Dumbbell className="h-4 w-4" /> Train {label} in the app
          <ArrowUpRight className="h-4 w-4" />
        </a>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => router.push(`/workouts/new?muscle=${muscle}`)}
            className="flex flex-col items-center gap-1 rounded-lg bg-red-600/90 px-2 py-2 text-[11px] font-medium text-white hover:bg-red-500"
          >
            <Dumbbell className="h-4 w-4" /> Train
          </button>
          <button
            type="button"
            disabled={!topExerciseId}
            onClick={() => topExerciseId && openDemo(topExerciseId)}
            className="flex flex-col items-center gap-1 rounded-lg bg-surface-2 px-2 py-2 text-[11px] font-medium text-foreground hover:bg-surface-2 disabled:opacity-40"
          >
            <PlayCircle className="h-4 w-4" /> Demo
          </button>
          <button
            type="button"
            onClick={() =>
              openCoachWith(`How should I train my ${label}?`, {
                muscle,
                label,
                heat: Number(heat.toFixed(2)),
              })
            }
            className="flex flex-col items-center gap-1 rounded-lg bg-surface-2 px-2 py-2 text-[11px] font-medium text-foreground hover:bg-surface-2"
          >
            <MessageCircle className="h-4 w-4" /> Coach
          </button>
        </div>
      )}
    </>
  );
}

export function MuscleStatPanel() {
  const mobile = useIsMobileArena();
  const reduced = useReducedMotion();
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);

  const showcase = isShowcase();

  if (mobile) {
    return (
      <AnimatePresence>
        {selectedMuscle && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-overlay lg:hidden"
              aria-label="Close stats"
              onClick={() => setSelectedMuscle(null)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={reduced ? { duration: 0.15 } : { type: "spring", damping: 28, stiffness: 320 }}
              className={cn(
                "fixed left-0 right-0 z-[45] max-h-[70dvh] lg:hidden",
                showcase ? "bottom-0" : "bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-h-[55dvh]",
              )}
            >
              <GlassPanel
                variant="sheet"
                className={cn("overflow-y-auto p-4 pb-6", showcase ? "max-h-[70dvh]" : "max-h-[55dvh]")}
              >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface-2" />
                <StatBody muscle={selectedMuscle} onClose={() => setSelectedMuscle(null)} />
              </GlassPanel>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {selectedMuscle && (
        <motion.aside
          initial={{ x: 320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 320, opacity: 0 }}
          transition={{ type: "spring", damping: 24, stiffness: 280 }}
          className={cn(
            "pointer-events-auto absolute right-0 top-0 z-25 hidden h-full w-80 overflow-y-auto border-l border-border bg-background/95 p-4 backdrop-blur-md lg:block xl:w-80",
          )}
        >
          <StatBody muscle={selectedMuscle} onClose={() => setSelectedMuscle(null)} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
