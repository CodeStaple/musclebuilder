"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";

type Prescription = {
  sets: number;
  reps: number;
  weight_kg: number;
  rpe: number;
  source: "default" | "progression";
};

type LastSession = {
  weight_kg: number;
  reps: number;
  rpe: number | null;
  date: string | null;
} | null;

type PersonalBest = {
  weight_kg: number;
  reps: number;
  estimated_1rm: number;
  date: string | null;
} | null;

type Recommendation = {
  recommended: {
    exercise_id: string;
    name: string;
    score: number;
    freshness: number;
    is_compound: boolean;
    days_since_last: number | null;
    last_session: LastSession;
    personal_best: PersonalBest;
    prescription: Prescription;
    cues?: string[];
  } | null;
  headline: string;
  rationale: string;
  muscle_freshness_mean?: number;
};

export function EquipmentRecommendationCard({ data }: { data: Recommendation }) {
  if (!data?.recommended) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <p className="text-sm font-medium text-white">{data?.headline || "No recommendation yet"}</p>
        <p className="mt-1 text-xs text-zinc-500">{data?.rationale}</p>
      </div>
    );
  }

  const r = data.recommended;
  const meanFresh = data.muscle_freshness_mean ?? r.freshness;
  const freshLabel = meanFresh >= 0.65 ? "Fresh" : meanFresh >= 0.4 ? "Moderate" : "Fatigued";
  const freshColor =
    meanFresh >= 0.65
      ? "bg-emerald-500"
      : meanFresh >= 0.4
        ? "bg-amber-500"
        : "bg-red-500";

  const progressArrow =
    r.last_session && r.prescription.weight_kg > r.last_session.weight_kg ? "+" : "";

  return (
    <div className="overflow-hidden rounded-2xl border border-red-900/40 bg-gradient-to-br from-red-950/30 via-zinc-900/80 to-zinc-950 p-5 ring-1 ring-red-950/20">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-red-400">
            <Sparkles className="h-3 w-3" />
            Recommended for you
          </p>
          <h2 className="mt-1 text-xl font-semibold text-white">{r.name}</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            {r.is_compound ? "Compound" : "Isolation"}
            {r.days_since_last != null
              ? r.days_since_last === 0
                ? " · trained today"
                : r.days_since_last === 1
                  ? " · trained yesterday"
                  : ` · last trained ${r.days_since_last}d ago`
              : " · new for you"}
          </p>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className={`h-2 w-2 rounded-full ${freshColor}`} />
            <span className="text-xs font-medium text-zinc-300">{freshLabel}</span>
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
            {Math.round(meanFresh * 100)}% freshness
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Sets" value={String(r.prescription.sets)} />
        <Stat label="Reps" value={String(r.prescription.reps)} />
        <Stat
          label="Weight"
          value={`${r.prescription.weight_kg}kg`}
          hint={r.prescription.source === "progression" ? `${progressArrow}from last` : "starting"}
          accent={r.prescription.source === "progression"}
        />
      </div>

      {(r.last_session || r.personal_best) && (
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3 text-xs">
          {r.last_session && (
            <div>
              <p className="text-[10px] uppercase text-zinc-500">Last session</p>
              <p className="mt-0.5 font-mono text-zinc-200">
                {r.last_session.reps} × {r.last_session.weight_kg}kg
                {r.last_session.rpe != null && (
                  <span className="ml-1 text-zinc-500">@ RPE {r.last_session.rpe}</span>
                )}
              </p>
              {r.last_session.date && (
                <p className="text-[10px] text-zinc-600">{r.last_session.date}</p>
              )}
            </div>
          )}
          {r.personal_best && (
            <div>
              <p className="flex items-center gap-1 text-[10px] uppercase text-zinc-500">
                <TrendingUp className="h-2.5 w-2.5 text-emerald-500" /> Personal best
              </p>
              <p className="mt-0.5 font-mono text-zinc-200">
                ≈ {r.personal_best.estimated_1rm}kg <span className="text-zinc-500">1RM</span>
              </p>
              <p className="text-[10px] text-zinc-600">
                {r.personal_best.reps} × {r.personal_best.weight_kg}kg
              </p>
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-sm text-zinc-300">{data.rationale}</p>

      {!!r.cues?.length && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {r.cues.map((c) => (
            <li key={c} className="rounded-full bg-zinc-800/80 px-2 py-0.5 text-[11px] text-zinc-300">
              {c}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={`/workouts/new?exercise=${encodeURIComponent(r.exercise_id)}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Start workout
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border border-zinc-800 ${accent ? "bg-red-950/30" : "bg-zinc-900/60"} px-3 py-2 text-center`}
    >
      <p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-0.5 font-mono text-lg ${accent ? "text-red-200" : "text-white"}`}>{value}</p>
      {hint && <p className="text-[10px] text-zinc-600">{hint}</p>}
    </div>
  );
}
