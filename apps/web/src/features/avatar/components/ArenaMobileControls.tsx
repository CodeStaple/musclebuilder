"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3, Layers, RotateCcw, ScanEye, Plus } from "lucide-react";
import { GlassPanel } from "@/components/GlassPanel";
import { useAppStore } from "@/core/store";
import { cn } from "@/lib/utils";
import { LayerToggleContent } from "./LayerToggle";

export function ArenaMobileControls({
  insightsOpen,
  onInsightsOpen,
  layersOpen,
  onLayersOpen,
}: {
  insightsOpen: boolean;
  onInsightsOpen: (open: boolean) => void;
  layersOpen: boolean;
  onLayersOpen: (open: boolean) => void;
}) {
  const realisticMode = useAppStore((s) => s.realisticMode);
  const xrayEnabled = useAppStore((s) => s.xrayEnabled);
  const toggleXrayLayers = useAppStore((s) => s.toggleXrayLayers);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  const avatarMode = useAppStore((s) => s.avatarMode);

  if (avatarMode !== "anatomy") return null;

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-[35] lg:hidden">
        <GlassPanel
          variant="pill"
          className="pointer-events-auto absolute left-3 top-3 flex min-h-[44px] items-center gap-1.5 px-3 py-2"
        >
          <button
            type="button"
            onClick={() => onInsightsOpen(!insightsOpen)}
            className="flex items-center gap-1.5 text-xs font-medium text-foreground"
          >
            <BarChart3 className="h-4 w-4" />
            Insights
          </button>
        </GlassPanel>

        {realisticMode && (
          <GlassPanel
            variant="pill"
            className="pointer-events-auto absolute right-3 top-3 flex min-h-[44px] items-center gap-1.5 px-3 py-2"
          >
            <button
              type="button"
              onClick={() => onLayersOpen(!layersOpen)}
              className="flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <Layers className="h-4 w-4" />
              Layers
            </button>
          </GlassPanel>
        )}

        <div className="pointer-events-auto absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-2">
          <button
            type="button"
            onClick={toggleXrayLayers}
            aria-pressed={xrayEnabled}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full glass-light",
              xrayEnabled && "ring-2 ring-cyan-400",
            )}
            aria-label="Toggle X-Ray"
          >
            <ScanEye className="h-5 w-5 text-foreground" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMuscle(null)}
            className="flex h-11 w-11 items-center justify-center rounded-full glass-light"
            aria-label="Reset view"
          >
            <RotateCcw className="h-5 w-5 text-foreground" />
          </button>
        </div>

        <Link
          href="/workouts/new"
          className="pointer-events-auto absolute bottom-4 right-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-900/40"
          aria-label="Log workout"
        >
          <Plus className="h-6 w-6" />
        </Link>
      </div>

      <AnimatePresence>
        {layersOpen && realisticMode && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-overlay lg:hidden"
              onClick={() => onLayersOpen(false)}
              aria-label="Close layers"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-45 lg:hidden"
            >
              <GlassPanel variant="sheet" className="p-4 pb-6">
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface-2" />
                <LayerToggleContent />
              </GlassPanel>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
