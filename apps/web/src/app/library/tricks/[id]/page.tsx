"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Dumbbell,
  Lightbulb,
  PlayCircle,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import { api } from "@/core/api-client";
import { RepTempoAnimator } from "@/features/library/components/RepTempoAnimator";

type TrickDetail = {
  id: string;
  name: string;
  description: string;
  when_to_use?: string;
  category?: string;
  difficulty?: number;
  tempo?: string | null;
  rir_target?: number | null;
  duration_minutes_per_set?: number | null;
  best_for_exercises?: string[];
  rep_pattern?: Array<{
    label: string;
    count: number;
    tempo: string;
    intensity_factor: number;
    rest_after_s?: number;
  }>;
  key_cues?: string[];
  common_mistakes?: string[];
  science_summary?: string;
  research_url?: string;
  video_youtube_id?: string;
  muscles_targeted?: string[];
};

const labelize = (id: string) =>
  id.replace(/_/g, " ").replace(/\b(\w)/g, (c) => c.toUpperCase());

const CATEGORY_LABEL: Record<string, string> = {
  intensity: "Intensity Method",
  volume: "Volume Tool",
  form: "Form / Technique",
  nutrition: "Nutrition",
  programming: "Programming",
};

export default function TrickDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [showVideo, setShowVideo] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["trick", id],
    queryFn: () => api<TrickDetail>(`/library/tricks/${encodeURIComponent(id)}`),
  });

  if (isLoading) {
    return <div className="m-6 h-40 animate-pulse rounded-xl bg-zinc-900" />;
  }
  if (!data) {
    return <p className="p-6 text-sm text-zinc-400">Trick not found.</p>;
  }

  const ytId = data.video_youtube_id;

  return (
    <div className="space-y-6 p-6 pb-24 max-w-4xl">
      <Link
        href="/library"
        className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
      >
        <ArrowLeft className="h-3 w-3" />
        Library
      </Link>

      {/* Hero */}
      <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-red-950/30 via-zinc-900/80 to-zinc-950 p-6">
        <p className="text-[10px] uppercase tracking-wider text-red-400">
          {CATEGORY_LABEL[data.category ?? ""] ?? "Technique"}
        </p>
        <h1 className="mt-1 text-3xl font-bold">{data.name}</h1>
        <p className="mt-2 text-sm text-zinc-300 max-w-2xl">{data.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {data.tempo && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1 text-xs">
              <Timer className="h-3 w-3" />
              Tempo <span className="font-mono">{data.tempo}</span>
            </span>
          )}
          {data.rir_target != null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1 text-xs">
              <Target className="h-3 w-3" /> RIR {data.rir_target}
            </span>
          )}
          {data.duration_minutes_per_set != null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1 text-xs">
              <Timer className="h-3 w-3" /> ~{data.duration_minutes_per_set} min / set
            </span>
          )}
          {!!data.difficulty && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-xs">
              Difficulty
              <span className="ml-1 inline-flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full ${i < (data.difficulty ?? 0) ? "bg-red-500" : "bg-zinc-700"}`}
                  />
                ))}
              </span>
            </span>
          )}
        </div>

        {data.when_to_use && (
          <p className="mt-4 rounded-lg border border-amber-900/40 bg-amber-950/20 p-3 text-xs text-amber-200">
            <Lightbulb className="mr-1 inline h-3 w-3" /> When to use: {data.when_to_use}
          </p>
        )}
      </div>

      {/* Animator + Video grid */}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {data.rep_pattern && data.rep_pattern.length > 0 ? (
          <RepTempoAnimator pattern={data.rep_pattern} />
        ) : (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 text-sm text-zinc-500">
            This technique has no rep pattern — focus on the cues + science below.
          </div>
        )}

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3">
          {ytId ? (
            showVideo ? (
              <div className="aspect-video overflow-hidden rounded-xl bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&autoplay=1`}
                  title={`${data.name} demo`}
                  loading="lazy"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowVideo(true)}
                className="flex aspect-video w-full items-center justify-center rounded-xl bg-zinc-950 ring-1 ring-zinc-800 hover:ring-red-700"
              >
                <PlayCircle className="h-10 w-10 text-red-500" />
              </button>
            )
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-xl bg-zinc-950 text-xs text-zinc-500">
              No video yet
            </div>
          )}
          <p className="mt-3 text-xs text-zinc-500">Demo video</p>
        </div>
      </div>

      {/* Cues + mistakes side-by-side */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.key_cues && data.key_cues.length > 0 && (
          <div className="rounded-2xl border border-emerald-900/30 bg-emerald-950/10 p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Sparkles className="h-4 w-4" /> Coach cues
            </h2>
            <ul className="mt-3 space-y-2">
              {data.key_cues.map((c, i) => (
                <li key={i} className="flex gap-2 text-sm text-zinc-300">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-900/60 text-[10px] text-emerald-200">
                    {i + 1}
                  </span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {data.common_mistakes && data.common_mistakes.length > 0 && (
          <div className="rounded-2xl border border-red-900/30 bg-red-950/10 p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-red-300">
              <AlertTriangle className="h-4 w-4" /> Common mistakes
            </h2>
            <ul className="mt-3 space-y-2">
              {data.common_mistakes.map((c, i) => (
                <li key={i} className="flex gap-2 text-sm text-zinc-300">
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Best-for + apply */}
      {data.best_for_exercises && data.best_for_exercises.length > 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Dumbbell className="h-4 w-4" /> Best applied to
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.best_for_exercises.map((eid) => (
              <Link
                key={eid}
                href={`/workouts/new?exercise=${encodeURIComponent(eid)}&tempo=${encodeURIComponent(data.tempo ?? "")}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-red-700 hover:text-white"
              >
                {labelize(eid)}
                <Sparkles className="h-3 w-3 text-red-400" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Science */}
      {(data.science_summary || data.research_url) && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookOpen className="h-4 w-4" /> Why it works
          </h2>
          {data.science_summary && (
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">{data.science_summary}</p>
          )}
          {data.research_url && (
            <a
              href={data.research_url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-xs text-red-400 hover:underline"
            >
              Research source →
            </a>
          )}
        </div>
      )}
    </div>
  );
}
