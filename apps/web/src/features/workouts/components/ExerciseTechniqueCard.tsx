"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { AlertTriangle, BookOpen, ChevronDown, PlayCircle, Wind } from "lucide-react";
import { getTechnique } from "@/features/workouts/lib/exerciseTechnique";
import { buildVideoEmbedUrl, getExerciseMedia } from "@/features/workouts/lib/exerciseMedia";

const Mixamo3DAnimator = dynamic(
  () => import("./Mixamo3DAnimator").then((m) => m.Mixamo3DAnimator),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-500">
        Loading 3D…
      </div>
    ),
  },
);

type Props = {
  exerciseId: string;
  exerciseName: string;
  cues?: string[];
  /** Render with the embedded video collapsed by default. */
  defaultVideoOpen?: boolean;
  /** Equipment id from the gym catalog — when supplied we render the matching
   *  Technogym machine alongside the lifter. */
  equipmentId?: string;
};

export function ExerciseTechniqueCard({
  exerciseId,
  exerciseName,
  cues = [],
  defaultVideoOpen = false,
  equipmentId,
}: Props) {
  const technique = getTechnique(exerciseId, exerciseName);
  const media = getExerciseMedia(exerciseId);
  const [showVideo, setShowVideo] = useState(defaultVideoOpen);
  const embed = buildVideoEmbedUrl(exerciseId, exerciseName);

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/70 to-zinc-950 p-4">
      <div>
        <p className="text-[10px] uppercase tracking-wider text-zinc-500">
          How to perform
        </p>
        <h2 className="text-lg font-semibold text-white">{exerciseName}</h2>
      </div>

      {/* Animator + (optional) video side-by-side */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="aspect-[5/6] md:aspect-auto md:h-[320px]">
          <Mixamo3DAnimator
            pattern={technique.animation}
            equipmentId={equipmentId}
          />
        </div>
        <div className="md:h-[320px]">
          {media?.youtubeId && showVideo ? (
            <div className="h-full overflow-hidden rounded-2xl border border-zinc-800 bg-black">
              <iframe
                src={embed.src + "&autoplay=1"}
                title={`${exerciseName} demo`}
                loading="lazy"
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          ) : media?.youtubeId ? (
            <button
              type="button"
              onClick={() => setShowVideo(true)}
              className="flex h-full w-full items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 hover:border-red-700"
            >
              <div className="flex flex-col items-center gap-2 text-zinc-400">
                <PlayCircle className="h-10 w-10 text-red-500" />
                <span className="text-xs">Watch video demo</span>
                {media.source && (
                  <span className="text-[10px] text-zinc-600">{media.source}</span>
                )}
              </div>
            </button>
          ) : (
            <a
              href={embed.href}
              target="_blank"
              rel="noreferrer"
              className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 text-xs text-zinc-400 hover:border-red-700"
            >
              <PlayCircle className="h-8 w-8 text-zinc-600" />
              Search YouTube tutorials
            </a>
          )}
        </div>
      </div>

      {/* Setup / Execution columns */}
      <div className="grid gap-3 md:grid-cols-2">
        <StepList title="Setup" steps={technique.setup} tint="cyan" />
        <StepList title="Execution" steps={technique.execution} tint="red" />
      </div>

      {/* Breathing + red flags */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-900/30 bg-emerald-950/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-300">
            <Wind className="h-3 w-3" />
            Breathing
          </p>
          <p className="mt-1 text-sm text-zinc-300">{technique.breathing}</p>
        </div>
        <div className="rounded-xl border border-red-900/30 bg-red-950/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-red-300">
            <AlertTriangle className="h-3 w-3" />
            Watch for
          </p>
          <ul className="mt-1 space-y-1 text-sm text-zinc-300">
            {technique.red_flags.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full bg-red-500" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Coach cues (catalog) — collapsed */}
      {cues.length > 0 && <CoachCues cues={cues} />}
    </div>
  );
}

function StepList({
  title,
  steps,
  tint,
}: {
  title: string;
  steps: string[];
  tint: "red" | "cyan";
}) {
  const ringClass =
    tint === "red"
      ? "border-red-900/30 bg-red-950/10"
      : "border-cyan-900/30 bg-cyan-950/10";
  const badgeClass =
    tint === "red"
      ? "bg-red-900/50 text-red-200"
      : "bg-cyan-900/50 text-cyan-200";
  return (
    <div className={`rounded-xl border ${ringClass} p-3`}>
      <p className="text-xs font-semibold uppercase text-zinc-300">{title}</p>
      <ol className="mt-2 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2 text-sm text-zinc-300">
            <span
              className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${badgeClass}`}
            >
              {i + 1}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CoachCues({ cues }: { cues: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-zinc-800">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs text-zinc-400 hover:text-white"
      >
        <span className="flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5" />
          Short cues from the catalog ({cues.length})
        </span>
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-zinc-800 px-3 py-2">
          <ul className="flex flex-wrap gap-1.5">
            {cues.map((c) => (
              <li key={c} className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200">
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
