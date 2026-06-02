"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { useAppStore } from "@/core/store";
import { DEMO_HEATMAP, heatToColor, type MuscleId } from "@/features/avatar/model/muscles";

function toHeatmapData(raw: Record<string, number>, palette: "viridis" | "ryb") {
  return Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, { heat: v, color: heatToColor(v, palette) }]),
  );
}

/**
 * The public marketing embed renders under /embed and shares the app origin's
 * localStorage — so a logged-in visitor would otherwise see their *real*
 * (often empty/zero) heatmap. Force the demo heatmap there so the showcase is
 * always lit up regardless of auth.
 */
function isShowcaseContext() {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/embed");
}

export function useHeatmap() {
  const mode = useAppStore((s) => s.heatmapMode);
  const palette = useAppStore((s) => s.palette);
  const showcase = isShowcaseContext();
  const authed = useIsAuthed();
  const hasToken = authed && !showcase;

  return useQuery({
    queryKey: ["heatmap", mode, palette, hasToken, showcase],
    queryFn: async () => {
      if (showcase || !authed) {
        return { data: toHeatmapData(DEMO_HEATMAP, palette), isDemo: true as const };
      }
      try {
        const raw = await api<Record<string, number>>(`/heatmap/${mode}`);
        return { data: toHeatmapData(raw, palette), isDemo: false as const };
      } catch {
        return { data: toHeatmapData(DEMO_HEATMAP, palette), isDemo: true as const };
      }
    },
    select: (result) => result,
    staleTime: 30_000,
  });
}

export function useHeatmapValues() {
  const { data, ...rest } = useHeatmap();
  return {
    heatmap: data?.data ?? toHeatmapData(DEMO_HEATMAP, "viridis"),
    isDemo: data?.isDemo ?? true,
    ...rest,
  };
}

export function topMuscles(heatmap: Record<string, { heat: number; color: string }>, n = 5) {
  return Object.entries(heatmap)
    .sort(([, a], [, b]) => b.heat - a.heat)
    .slice(0, n) as [MuscleId, { heat: number; color: string }][];
}
