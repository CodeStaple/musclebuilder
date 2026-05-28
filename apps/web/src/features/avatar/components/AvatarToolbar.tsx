"use client";

import { useAppStore } from "@/core/store";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { ANIMATION_CLIPS } from "../model/muscles";

export function AvatarToolbar() {
  const avatarMode = useAppStore((s) => s.avatarMode);
  const setAvatarMode = useAppStore((s) => s.setAvatarMode);
  const heatmapMode = useAppStore((s) => s.heatmapMode);
  const setHeatmapMode = useAppStore((s) => s.setHeatmapMode);
  const xrayEnabled = useAppStore((s) => s.xrayEnabled);
  const toggleXrayLayers = useAppStore((s) => s.toggleXrayLayers);
  const realisticMode = useAppStore((s) => s.realisticMode);
  const palette = useAppStore((s) => s.palette);
  const setPalette = useAppStore((s) => s.setPalette);
  const autoRotate = useAppStore((s) => s.autoRotate);
  const setAutoRotate = useAppStore((s) => s.setAutoRotate);
  const selectedClipId = useAppStore((s) => s.selectedClipId);
  const setSelectedClipId = useAppStore((s) => s.setSelectedClipId);
  const { isDemo } = useHeatmapValues();

  return (
    <div className="relative z-30 flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-zinc-950/90 p-3 backdrop-blur-sm">
      <div className="flex rounded-lg bg-zinc-900 p-0.5 ring-1 ring-zinc-800">
        {(["anatomy", "workout"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setAvatarMode(m)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              avatarMode === m ? "bg-red-600 text-white shadow" : "text-zinc-400 hover:text-white"
            }`}
          >
            {m === "anatomy" ? "Arena" : m}
          </button>
        ))}
      </div>
      {avatarMode === "anatomy" && (
        <>
          <div className="flex rounded-lg bg-zinc-900 p-0.5 ring-1 ring-zinc-800">
            {(["current", "predicted"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setHeatmapMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                  heatmapMode === m ? "bg-orange-600 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleXrayLayers}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              xrayEnabled ? "bg-cyan-700 text-white" : "bg-zinc-900 text-zinc-400 ring-1 ring-zinc-800"
            }`}
          >
            X-Ray
          </button>
          {realisticMode && (
            <span className="rounded-lg bg-emerald-950/80 px-2.5 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-800">
              Realistic
            </span>
          )}
          <button
            type="button"
            onClick={() => setPalette(palette === "viridis" ? "ryb" : "viridis")}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 ring-1 ring-zinc-800 hover:text-white"
          >
            Palette: {palette}
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              autoRotate ? "bg-violet-700 text-white" : "bg-zinc-900 text-zinc-400 ring-1 ring-zinc-800"
            }`}
          >
            Auto-rotate
          </button>
        </>
      )}
      {avatarMode === "workout" && (
        <select
          value={selectedClipId}
          onChange={(e) => setSelectedClipId(e.target.value)}
          className="rounded-lg bg-zinc-900 px-2 py-1.5 text-xs text-zinc-300 ring-1 ring-zinc-800"
        >
          {ANIMATION_CLIPS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      )}
      {isDemo && avatarMode === "anatomy" && (
        <span className="ml-auto text-xs text-amber-500/90">demo data</span>
      )}
    </div>
  );
}
