"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { useAppStore } from "@/core/store";
import { getMuscleLabel } from "../model/muscles";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useIsMobileArena } from "../hooks/useIsMobileArena";

export function HudOverlay() {
  const mobile = useIsMobileArena();
  const { heatmap } = useHeatmapValues();
  const hoveredMuscle = useAppStore((s) => s.hoveredMuscle);
  const floatingDamage = useAppStore((s) => s.floatingDamage);
  const removeFloatingDamage = useAppStore((s) => s.removeFloatingDamage);

  useEffect(() => {
    const timers = floatingDamage.map((d) =>
      setTimeout(() => removeFloatingDamage(d.id), 1200),
    );
    return () => timers.forEach(clearTimeout);
  }, [floatingDamage, removeFloatingDamage]);

  const hoverHeat = hoveredMuscle ? heatmap[hoveredMuscle]?.heat ?? 0 : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-[15]">
      <AnimatePresence>
        {floatingDamage.map((d) => (
          <FloatingHeatBurst key={d.id} id={d.id} muscle={d.muscle} value={d.value} screen={d.screen} />
        ))}
      </AnimatePresence>

      {hoverHeat !== null && hoveredMuscle && !mobile && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-zinc-950/80 px-4 py-1.5 text-xs text-zinc-300 ring-1 ring-zinc-800 backdrop-blur-md">
          <span className="font-medium text-white">{getMuscleLabel(hoveredMuscle)}</span>
          <span className="mx-2 text-zinc-600">·</span>
          <span className="text-orange-400">{(hoverHeat * 100).toFixed(0)}% heat</span>
        </div>
      )}
    </div>
  );
}

function FloatingHeatBurst({
  value,
  screen,
}: {
  id: string;
  muscle: string;
  value: number;
  screen?: { x: number; y: number };
}) {
  const style = screen
    ? { left: screen.x, top: screen.y, transform: "translate(-50%, -50%)" }
    : { left: "50%", top: "45%", transform: "translate(-50%, -50%)" };

  return (
    <motion.div
      initial={{ opacity: 0, y: 0, scale: 0.5 }}
      animate={{ opacity: 1, y: -36, scale: 1 }}
      exit={{ opacity: 0, y: -56 }}
      className="pointer-events-none absolute text-base font-bold text-orange-400 drop-shadow-[0_0_8px_rgba(249,115,22,0.8)]"
      style={style}
    >
      {value.toFixed(2)} heat
    </motion.div>
  );
}

export function HotMuscleBadge({
  muscle,
  heat,
  color,
}: {
  muscle: import("../model/muscles").MuscleId;
  heat: number;
  color: string;
}) {
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  return (
    <button
      type="button"
      onClick={() => setSelectedMuscle(muscle)}
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-opacity hover:opacity-80"
      style={{ backgroundColor: `${color}33`, color }}
    >
      {getMuscleLabel(muscle)} {heat.toFixed(2)}
    </button>
  );
}
