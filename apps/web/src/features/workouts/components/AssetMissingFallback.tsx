"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { BookOpen, Download } from "lucide-react";
import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

const Exercise3DAnimator = dynamic(
  () => import("./Exercise3DAnimator").then((m) => m.Exercise3DAnimator),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
        Loading preview…
      </div>
    ),
  },
);

type Props = {
  pattern: AnimationPattern;
  mixamoSearchTerm: string;
  equipmentId?: string;
};

/**
 * Shown when Mixamo GLB assets are missing. Displays a setup guide over a
 * faded procedural humanoid preview (opt-in full procedural animator).
 */
export function AssetMissingFallback({ pattern, mixamoSearchTerm, equipmentId }: Props) {
  const [showProcedural, setShowProcedural] = useState(false);

  if (showProcedural) {
    return (
      <div className="relative h-full w-full">
        <Exercise3DAnimator pattern={pattern} equipmentId={equipmentId} />
        <div className="absolute bottom-3 right-3 z-10">
          <button
            type="button"
            onClick={() => setShowProcedural(false)}
            className="rounded-lg bg-black/60 px-2 py-1 text-[10px] text-zinc-300 backdrop-blur hover:bg-black/80"
          >
            Back to setup guide
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/60 to-zinc-950">
      {/* Faded procedural preview behind the card */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.18]">
        <Exercise3DAnimator pattern={pattern} equipmentId={equipmentId} cycleSeconds={6} />
      </div>

      <div className="relative flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="rounded-full bg-zinc-800/80 p-3">
          <Download className="h-6 w-6 text-red-400" />
        </div>

        <div className="max-w-xs space-y-2">
          <p className="text-sm font-medium text-zinc-100">3D demo asset not yet downloaded</p>
          <p className="text-xs text-zinc-400">
            Get the free Mixamo asset for{" "}
            <span className="font-medium text-zinc-200">&ldquo;{mixamoSearchTerm}&rdquo;</span>
          </p>
        </div>

        <ol className="max-w-xs space-y-1.5 text-left text-[11px] text-zinc-400">
          <li className="flex gap-2">
            <span className="font-mono text-zinc-500">1.</span>
            Visit mixamo.com (free Adobe account)
          </li>
          <li className="flex gap-2">
            <span className="font-mono text-zinc-500">2.</span>
            Search &ldquo;{mixamoSearchTerm}&rdquo;, apply to Y Bot, download FBX
          </li>
          <li className="flex gap-2">
            <span className="font-mono text-zinc-500">3.</span>
            Convert with FBX2glTF → save as{" "}
            <code className="text-zinc-300">public/3d/animations/{pattern}.glb</code>
          </li>
        </ol>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <a
            href="/3d/README.md"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Open setup guide
          </a>
          <button
            type="button"
            onClick={() => setShowProcedural(true)}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white"
          >
            Show basic preview
          </button>
        </div>
      </div>
    </div>
  );
}
