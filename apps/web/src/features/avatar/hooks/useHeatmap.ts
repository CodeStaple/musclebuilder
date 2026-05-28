"use client";

import { useQuery } from "@tanstack/react-query";
import { api, getToken } from "@/core/api-client";
import { useAppStore } from "@/core/store";
import { DEMO_HEATMAP, heatToColor, type MuscleId } from "@/features/avatar/model/muscles";

function toHeatmapData(raw: Record<string, number>, palette: "viridis" | "ryb") {
  return Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, { heat: v, color: heatToColor(v, palette) }]),
  );
}

export function useHeatmap() {
  const mode = useAppStore((s) => s.heatmapMode);
  const palette = useAppStore((s) => s.palette);
  const hasToken = typeof window !== "undefined" && !!getToken();

  return useQuery({
    queryKey: ["heatmap", mode, palette, hasToken],
    queryFn: async () => {
      if (!getToken()) {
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
