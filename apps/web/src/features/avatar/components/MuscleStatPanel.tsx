"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { api, getToken } from "@/core/api-client";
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
import { cn } from "@/lib/utils";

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
  const { heatmap, isDemo } = useHeatmapValues();
  const { levelUp } = useSfx();

  const heat = heatmap[muscle]?.heat ?? 0;
  const recovery = 1 - heat;
  const label = getMuscleLabel(muscle);

  const { data: events } = useQuery({
    queryKey: ["muscle-events", muscle, isDemo],
    enabled: !!muscle,
    queryFn: async () => {
      if (isDemo || !getToken()) return DEMO_MUSCLE_EVENTS[muscle] ?? [];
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
      if (isDemo || !getToken()) return DEMO_HEATMAP;
      try {
        return await api<Record<string, number>>("/heatmap/predicted");
      } catch {
        return DEMO_HEATMAP;
      }
    },
  });

  const predictedHeat = predictedRaw?.[muscle] ?? heat * 0.65;
  const predictedValues = [heat, heat * 0.94, heat * 0.88, (heat + predictedHeat) / 2, predictedHeat, predictedHeat * 0.95];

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
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Muscle stats</p>
          <h3 className="text-lg font-bold text-white">{label}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs text-zinc-400">
          <span>Recovery</span>
          <span className="font-mono text-emerald-400">{(recovery * 100).toFixed(0)}%</span>
        </div>
        <div className="relative h-3 overflow-hidden rounded-full bg-zinc-800">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ backgroundColor: heatToHex(heat, palette) }}
            initial={{ width: 0 }}
            animate={{ width: `${recovery * 100}%` }}
            transition={{ duration: 0.6 }}
          />
        </div>
        <p className="mt-1 text-xs text-zinc-500">Heat: {heat.toFixed(2)} · Stimulus load</p>
      </div>

      <div className="mb-4">
        <p className="mb-1 text-xs font-medium text-zinc-400">
          Predicted heat (24h) · est. {(predictedHeat * 100).toFixed(0)}%
        </p>
        <Sparkline values={predictedValues} />
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-zinc-400">Top hits</p>
        <ul className="space-y-2">
          {(events ?? []).slice(0, 3).map((e) => (
            <li
              key={`${e.timestamp}-${e.exercise}`}
              className="flex items-center justify-between rounded-lg bg-zinc-900/80 px-2 py-1.5 text-sm"
            >
              <span className="truncate text-zinc-300">{e.exercise}</span>
              <span className="font-mono text-red-400">+{e.contribution?.toFixed(2)}</span>
            </li>
          ))}
          {(!events || events.length === 0) && (
            <li className="text-xs text-zinc-500">No recent stimulus logged.</li>
          )}
        </ul>
      </div>
    </>
  );
}

export function MuscleStatPanel() {
  const mobile = useIsMobileArena();
  const reduced = useReducedMotion();
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);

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
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              aria-label="Close stats"
              onClick={() => setSelectedMuscle(null)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={reduced ? { duration: 0.15 } : { type: "spring", damping: 28, stiffness: 320 }}
              className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-[45] max-h-[55dvh] lg:hidden"
            >
              <GlassPanel variant="sheet" className="max-h-[55dvh] overflow-y-auto p-4 pb-6">
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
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
            "pointer-events-auto absolute right-0 top-0 z-25 hidden h-full w-80 overflow-y-auto border-l border-zinc-800 bg-zinc-950/95 p-4 backdrop-blur-md lg:block xl:w-80",
          )}
        >
          <StatBody muscle={selectedMuscle} onClose={() => setSelectedMuscle(null)} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
