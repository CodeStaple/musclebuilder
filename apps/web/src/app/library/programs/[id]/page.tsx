"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/core/api-client";

type Phase = {
  name: string;
  weeks: number[];
  rir_target?: number;
  rpe_target?: number;
  intensity_pct?: number;
  focus?: string;
};

type Day = {
  name: string;
  exercises: Array<{
    exercise_id: string;
    name: string;
    sets: number | null;
    reps: string | number;
    primary_muscles: string[];
    cues: string[];
    rest_s: number;
  }>;
};

type ProgramDetail = {
  id: string;
  name: string;
  headline?: string;
  subtitle?: string;
  days_per_week: number;
  total_weeks?: number;
  deload_every_weeks?: number;
  session_minutes?: number;
  ideal_for?: string[];
  goal_tags?: string[];
  experience_min_months?: number;
  weekly_sets_per_muscle?: Record<string, number>;
  phases?: Phase[];
  primary_lifts?: string[];
  expected_progress?: string;
  prerequisites?: string[];
  warm_up_protocol?: string;
  cool_down_protocol?: string;
  structure: {
    description?: string;
    days: Day[];
  };
};

const muscleLabel = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);

function PhaseStrip({ phases }: { phases: Phase[] }) {
  const totalWeeks = phases.reduce((acc, p) => acc + p.weeks.length, 0);
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Periodization</h3>
        <span className="text-xs text-zinc-500">{totalWeeks}-week block</span>
      </div>
      <div className="flex h-8 overflow-hidden rounded-lg ring-1 ring-zinc-800">
        {phases.map((p, i) => {
          const isDeload = /deload/i.test(p.name);
          const isHeavy = (p.intensity_pct ?? 0) >= 0.8;
          const bg = isDeload
            ? "bg-emerald-600"
            : isHeavy
              ? "bg-gradient-to-r from-red-700 to-red-500"
              : "bg-gradient-to-r from-cyan-700 to-cyan-500";
          return (
            <div
              key={i}
              className={`relative flex items-center justify-center ${bg} text-[10px] font-medium text-white`}
              style={{ flexGrow: p.weeks.length }}
              title={`${p.name} · weeks ${p.weeks.join(",")} · RPE ${p.rpe_target ?? "—"}`}
            >
              <span className="px-2 truncate">{p.name}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {phases.map((p, i) => (
          <div key={i} className="rounded-lg bg-zinc-950/60 p-3 ring-1 ring-zinc-800/50">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-white">{p.name}</p>
              <span className="font-mono text-[10px] text-zinc-500">
                wk {p.weeks[0]}–{p.weeks[p.weeks.length - 1]}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px]">
              <Stat label="Intensity" value={p.intensity_pct ? `${Math.round(p.intensity_pct * 100)}%` : "—"} />
              <Stat label="RPE" value={p.rpe_target?.toFixed(1) ?? "—"} />
              <Stat label="RIR" value={String(p.rir_target ?? "—")} />
            </div>
            {p.focus && <p className="mt-2 text-[11px] text-zinc-400">{p.focus}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-zinc-900 px-1 py-0.5 text-center">
      <p className="text-[9px] uppercase text-zinc-500">{label}</p>
      <p className="font-mono text-zinc-200">{value}</p>
    </div>
  );
}

function WeeklyVolumeChart({ volumes }: { volumes: Record<string, number> }) {
  const entries = Object.entries(volumes).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
      <h3 className="text-sm font-semibold text-white">Weekly working sets per muscle</h3>
      <p className="mt-0.5 text-xs text-zinc-500">10–20 is the typical hypertrophy sweet spot.</p>
      <div className="mt-3 space-y-2">
        {entries.map(([muscle, sets]) => (
          <div key={muscle}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">{muscleLabel(muscle)}</span>
              <span className="font-mono text-zinc-500">{sets} sets</span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-900">
              <div
                className={`h-full rounded-full ${
                  sets > 20 ? "bg-orange-500" : sets >= 10 ? "bg-emerald-500" : "bg-amber-500"
                }`}
                style={{ width: `${(sets / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[10px] text-zinc-600">
        Volume zones: <span className="text-amber-400">&lt;10 maintenance</span> ·{" "}
        <span className="text-emerald-400">10–20 growth</span> ·{" "}
        <span className="text-orange-400">&gt;20 advanced</span>
      </p>
    </div>
  );
}

function DayCard({ day, index }: { day: Day; index: number }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 hover:bg-zinc-900"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-950/60 font-mono text-[11px] text-red-300">
            {index + 1}
          </span>
          <span className="text-sm font-medium text-white">{day.name}</span>
          <span className="text-xs text-zinc-500">{day.exercises.length} exercises</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-zinc-500 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="border-t border-zinc-800 p-3">
          <ul className="space-y-1">
            {day.exercises.map((ex, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-zinc-900/60">
                <Link
                  href={`/workouts/new?exercise=${encodeURIComponent(ex.exercise_id)}`}
                  className="flex min-w-0 flex-1 items-center gap-2"
                >
                  <span className="font-mono text-[10px] text-zinc-600">#{i + 1}</span>
                  <span className="min-w-0">
                    <p className="truncate text-sm text-white">{ex.name}</p>
                    {ex.primary_muscles.length > 0 && (
                      <p className="truncate text-[10px] text-zinc-500">
                        {ex.primary_muscles.slice(0, 2).map((m) => m.replace(/_/g, " ")).join(" · ")}
                      </p>
                    )}
                  </span>
                </Link>
                <span className="shrink-0 font-mono text-xs text-zinc-400">
                  {ex.sets}×{ex.reps}
                </span>
                <span className="shrink-0 text-[10px] text-zinc-600">
                  {ex.rest_s}s rest
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["program", id],
    queryFn: () => api<ProgramDetail>(`/programs/${encodeURIComponent(id)}`),
  });

  const apply = useMutation({
    mutationFn: () => api(`/programs/${encodeURIComponent(id)}/apply`, { method: "POST" }),
    onSuccess: () => {
      toast.success("Program applied — visit Schedule to confirm");
      qc.invalidateQueries({ queryKey: ["schedule"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="m-6 h-40 animate-pulse rounded-xl bg-zinc-900" />;
  if (!data) return <p className="p-6 text-sm text-zinc-400">Program not found.</p>;

  const phases = data.phases ?? [];
  const days = data.structure?.days ?? [];

  return (
    <div className="space-y-6 p-6 pb-24 max-w-5xl">
      <Link
        href="/library"
        className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
      >
        <ArrowLeft className="h-3 w-3" />
        Library
      </Link>

      {/* Hero */}
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-cyan-950/30 via-zinc-900/80 to-zinc-950 p-6">
        <p className="text-[10px] uppercase tracking-wider text-cyan-400">
          {data.goal_tags?.[0] ?? "Program"}
          {data.experience_min_months ? ` · ${data.experience_min_months}+ months exp` : ""}
        </p>
        <h1 className="mt-1 text-3xl font-bold">{data.name}</h1>
        {data.subtitle && <p className="mt-2 text-sm text-zinc-300 max-w-2xl">{data.subtitle}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Hero label="Frequency" value={`${data.days_per_week}d / wk`} icon={Calendar} />
          {data.total_weeks && (
            <Hero label="Duration" value={`${data.total_weeks} wks`} icon={Target} />
          )}
          {data.session_minutes && (
            <Hero label="Session" value={`${data.session_minutes} min`} icon={Clock} />
          )}
          {data.deload_every_weeks && (
            <Hero label="Deload" value={`every ${data.deload_every_weeks} wks`} icon={Sparkles} />
          )}
        </div>

        {data.ideal_for && data.ideal_for.length > 0 && (
          <div className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
            <Users className="h-3 w-3" />
            Best for: <span className="text-zinc-200">{data.ideal_for.join(", ")}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => apply.mutate()}
            disabled={apply.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {apply.isPending ? "Applying…" : "Apply this program"}
          </button>
          <Link
            href="/workouts/new"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-red-700"
          >
            Start today&apos;s session
          </Link>
        </div>
      </div>

      {/* Phase strip + Volume chart */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        {phases.length > 0 && <PhaseStrip phases={phases} />}
        {data.weekly_sets_per_muscle && Object.keys(data.weekly_sets_per_muscle).length > 0 && (
          <WeeklyVolumeChart volumes={data.weekly_sets_per_muscle} />
        )}
      </div>

      {/* Day-by-day */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-white">Workout days ({days.length})</h2>
        <div className="grid gap-2 md:grid-cols-2">
          {days.map((d, i) => (
            <DayCard key={d.name + i} day={d} index={i} />
          ))}
        </div>
      </section>

      {/* Coach context */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.expected_progress && (
          <div className="rounded-2xl border border-emerald-900/30 bg-emerald-950/10 p-4">
            <p className="text-xs font-semibold uppercase text-emerald-300">Expected progress</p>
            <p className="mt-2 text-sm text-zinc-300">{data.expected_progress}</p>
          </div>
        )}
        {data.prerequisites && data.prerequisites.length > 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <p className="text-xs font-semibold uppercase text-zinc-300">Prerequisites</p>
            <ul className="mt-2 space-y-1 text-sm text-zinc-300">
              {data.prerequisites.map((p, i) => (
                <li key={i} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        )}
        {data.warm_up_protocol && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <p className="text-xs font-semibold uppercase text-zinc-300">Warm-up</p>
            <p className="mt-2 text-sm text-zinc-300">{data.warm_up_protocol}</p>
          </div>
        )}
        {data.cool_down_protocol && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <p className="text-xs font-semibold uppercase text-zinc-300">Cool-down</p>
            <p className="mt-2 text-sm text-zinc-300">{data.cool_down_protocol}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Hero({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
      <Icon className="h-3.5 w-3.5 text-cyan-400" />
      <p className="mt-1 text-[10px] uppercase text-zinc-500">{label}</p>
      <p className="font-mono text-sm text-white">{value}</p>
    </div>
  );
}
