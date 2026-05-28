"use client";

import Link from "next/link";
import { Volume2, VolumeX, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { GlassPanel } from "@/components/GlassPanel";
import { useAppStore } from "@/core/store";
import { cn } from "@/lib/utils";
import { useHeatmapValues } from "../hooks/useHeatmap";
import { useIsMobileArena } from "../hooks/useIsMobileArena";
import { ANIMATION_CLIPS } from "../model/muscles";
import { LayerToggleContent } from "./LayerToggle";

function Segment({
  options,
  value,
  onChange,
  activeClass = "bg-red-600 text-white",
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  activeClass?: string;
}) {
  return (
    <div className="flex rounded-lg bg-zinc-900/80 p-0.5 ring-1 ring-zinc-800/80">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors",
            value === o.id ? activeClass : "text-zinc-400 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ArenaCommandBar() {
  const mobileArena = useIsMobileArena();
  const { isDemo } = useHeatmapValues();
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
  const audioEnabled = useAppStore((s) => s.audioEnabled);
  const setAudioEnabled = useAppStore((s) => s.setAudioEnabled);
  const selectedClipId = useAppStore((s) => s.selectedClipId);
  const setSelectedClipId = useAppStore((s) => s.setSelectedClipId);
  const [moreOpen, setMoreOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);

  const barInner = (
    <div className="relative z-20 flex items-center gap-2 px-3 py-2 safe-top">
      <Segment
        options={[
          { id: "anatomy", label: "Arena" },
          { id: "workout", label: "Workout" },
        ]}
        value={avatarMode}
        onChange={(id) => setAvatarMode(id as "anatomy" | "workout")}
      />

      {!mobileArena && avatarMode === "anatomy" && (
        <>
          <Segment
            options={[
              { id: "current", label: "Current" },
              { id: "predicted", label: "Predicted" },
            ]}
            value={heatmapMode}
            onChange={(id) => setHeatmapMode(id as "current" | "predicted")}
            activeClass="bg-orange-600 text-white"
          />
          <button
            type="button"
            onClick={toggleXrayLayers}
            aria-pressed={xrayEnabled}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium",
              xrayEnabled ? "bg-cyan-700 text-white" : "bg-zinc-900/80 text-zinc-400 ring-1 ring-zinc-800",
            )}
          >
            X-Ray
          </button>
          {realisticMode && (
            <>
              <button
                type="button"
                onClick={() => setLayersOpen((o) => !o)}
                className="rounded-lg bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-300 ring-1 ring-zinc-800"
              >
                Layers
              </button>
              <span className="rounded-lg bg-emerald-950/80 px-2 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-800">
                Realistic
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => setPalette(palette === "viridis" ? "ryb" : "viridis")}
            className="rounded-lg bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-400 ring-1 ring-zinc-800 hover:text-white"
          >
            {palette}
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            aria-pressed={autoRotate}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium",
              autoRotate ? "bg-violet-700 text-white" : "bg-zinc-900/80 text-zinc-400 ring-1 ring-zinc-800",
            )}
          >
            Auto-rotate
          </button>
        </>
      )}

      {!mobileArena && avatarMode === "workout" && (
        <select
          value={selectedClipId}
          onChange={(e) => setSelectedClipId(e.target.value)}
          className="rounded-lg bg-zinc-900/80 px-2 py-1.5 text-xs text-zinc-300 ring-1 ring-zinc-800"
        >
          {ANIMATION_CLIPS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      )}

      <div className="ml-auto flex items-center gap-2">
        {isDemo && (
          <Link
            href="/signup"
            className="hidden rounded-full bg-red-600/90 px-2.5 py-1 text-[10px] font-medium text-white sm:inline-block"
          >
            Get started
          </Link>
        )}
        {!mobileArena && (
          <button
            type="button"
            onClick={() => setAudioEnabled(!audioEnabled)}
            className="rounded-lg p-2 text-zinc-400 hover:text-white"
            aria-label={audioEnabled ? "Mute" : "Sound on"}
          >
            {audioEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        )}
        {mobileArena && avatarMode === "anatomy" && (
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-zinc-400"
            aria-label="More options"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        )}
      </div>

      {moreOpen && mobileArena && (
        <GlassPanel variant="sheet" className="absolute left-3 right-3 top-full mt-2 p-3">
          <div className="flex flex-wrap gap-2">
            <Segment
              options={[
                { id: "current", label: "Current" },
                { id: "predicted", label: "Predicted" },
              ]}
              value={heatmapMode}
              onChange={(id) => setHeatmapMode(id as "current" | "predicted")}
              activeClass="bg-orange-600 text-white"
            />
            <button type="button" onClick={toggleXrayLayers} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs">
              X-Ray
            </button>
            <button
              type="button"
              onClick={() => setPalette(palette === "viridis" ? "ryb" : "viridis")}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs"
            >
              Palette
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs"
            >
              Rotate
            </button>
            <button
              type="button"
              onClick={() => setAudioEnabled(!audioEnabled)}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs"
            >
              Sound
            </button>
          </div>
        </GlassPanel>
      )}

      {layersOpen && realisticMode && !mobileArena && (
        <GlassPanel variant="sheet" className="absolute right-3 top-full mt-2 w-64 p-3">
          <LayerToggleContent />
        </GlassPanel>
      )}
    </div>
  );

  if (mobileArena) {
    return <GlassPanel variant="bar" className="relative shrink-0">{barInner}</GlassPanel>;
  }

  return (
    <div className="relative shrink-0 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-sm">
      {barInner}
    </div>
  );
}
