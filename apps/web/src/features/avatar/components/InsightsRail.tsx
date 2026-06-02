"use client";

import Link from "next/link";
import { GlassPanel } from "@/components/GlassPanel";
import { useHeatmapValues, topMuscles } from "../hooks/useHeatmap";
import { meanHeat } from "../model/muscles";
import { HotMuscleBadge } from "./HudOverlay";
import { cn } from "@/lib/utils";

function RecoveryRing({ value }: { value: number }) {
  const recovery = Math.round((1 - value) * 100);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#27272a" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={value > 0.6 ? "#ef4444" : value > 0.35 ? "#f97316" : "#22c55e"}
            strokeWidth="3"
            strokeDasharray={`${recovery} 100`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground">
          {recovery}
        </span>
      </div>
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-wider text-subtle">Recovery</p>
        <p className="text-xs font-semibold text-foreground">{recovery}% ready</p>
      </div>
    </div>
  );
}

export function InsightsRail({ className }: { className?: string }) {
  const { heatmap, isDemo, isLoading } = useHeatmapValues();
  const hotMuscles = topMuscles(heatmap, 5);
  const fatigue = meanHeat(heatmap);

  return (
    <GlassPanel
      variant="panel"
      className={cn(
        "z-20 flex w-56 shrink-0 flex-col gap-4 border-r border-border/80 p-4 lg:w-60",
        className,
      )}
    >
      <RecoveryRing value={fatigue} />

      <div>
        <p className="mb-2 text-[10px] uppercase tracking-wider text-subtle">Hottest muscles</p>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-6 animate-pulse rounded bg-surface-2" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {hotMuscles.slice(0, 5).map(([m, v]) => (
              <HotMuscleBadge key={m} muscle={m} heat={v.heat} color={v.color} />
            ))}
          </div>
        )}
        {isDemo && (
          <p className="mt-2 text-[10px] text-amber-600/80">Demo data until sign-in</p>
        )}
      </div>

      <div>
        <p className="mb-2 text-[10px] uppercase tracking-wider text-subtle">Quick actions</p>
        <div className="flex flex-col gap-1.5">
          <Link
            href="/workouts/new"
            className="rounded-lg bg-red-600 px-3 py-2 text-center text-xs font-medium text-white hover:bg-red-500"
          >
            Log workout
          </Link>
          <Link
            href="/schedule"
            className="rounded-lg bg-surface-2/80 px-3 py-2 text-center text-xs text-muted hover:bg-surface-2"
          >
            Planner
          </Link>
        </div>
      </div>
    </GlassPanel>
  );
}

/** Mobile insights drawer content */
export function InsightsContent() {
  return <InsightsRail className="!w-full !border-0 !bg-transparent !shadow-none" />;
}
