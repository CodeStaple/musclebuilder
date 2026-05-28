"use client";

import { useAppStore } from "@/core/store";
import { cn } from "@/lib/utils";

/** Shared layer controls — used in command bar dropdown and mobile sheet */
export function LayerToggleContent({ className }: { className?: string }) {
  const showSkin = useAppStore((s) => s.showSkin);
  const setShowSkin = useAppStore((s) => s.setShowSkin);
  const showMuscle = useAppStore((s) => s.showMuscle);
  const setShowMuscle = useAppStore((s) => s.setShowMuscle);
  const showSkeleton = useAppStore((s) => s.showSkeleton);
  const setShowSkeleton = useAppStore((s) => s.setShowSkeleton);
  const skinOpacity = useAppStore((s) => s.skinOpacity);
  const setSkinOpacity = useAppStore((s) => s.setSkinOpacity);

  const pills = [
    { label: "Skin", on: showSkin, toggle: () => setShowSkin(!showSkin) },
    { label: "Muscle", on: showMuscle, toggle: () => setShowMuscle(!showMuscle) },
    { label: "Bones", on: showSkeleton, toggle: () => setShowSkeleton(!showSkeleton) },
  ] as const;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-[10px] uppercase tracking-wider text-zinc-500">Anatomy layers</p>
      <div className="flex rounded-lg bg-zinc-900/80 p-0.5 ring-1 ring-zinc-800">
        {pills.map(({ label, on, toggle }) => (
          <button
            key={label}
            type="button"
            onClick={toggle}
            aria-pressed={on}
            className={cn(
              "min-h-[44px] flex-1 rounded-md px-2 py-1 text-[10px] font-medium uppercase tracking-wide",
              on ? "bg-red-700/90 text-white" : "text-zinc-500",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {showSkin && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500">Skin opacity</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={skinOpacity}
            onChange={(e) => setSkinOpacity(parseFloat(e.target.value))}
            className="h-2 flex-1 accent-red-600"
            aria-valuenow={skinOpacity}
            aria-label="Skin opacity"
          />
          <span className="w-8 text-right text-xs text-zinc-400">{Math.round(skinOpacity * 100)}%</span>
        </div>
      )}
    </div>
  );
}

export function LayerToggle() {
  const realisticMode = useAppStore((s) => s.realisticMode);
  if (!realisticMode) return null;
  return <LayerToggleContent />;
}
