"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";
import { Stagger, StaggerItem, motion } from "@/components/motion";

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
      <div className="rounded-2xl border border-border bg-surface/60 p-5">
        <p className="text-sm font-medium text-foreground">{data?.headline || "No recommendation yet"}</p>
        <p className="mt-1 text-xs text-subtle">{data?.rationale}</p>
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
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden rounded-2xl border border-red-900/40 bg-gradient-to-br from-red-950/30 via-surface/80 to-background p-5 ring-1 ring-red-950/20"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-red-400">
            <Sparkles className="h-3 w-3" />
            Recommended for you
          </p>
          <h2 className="mt-1 text-xl font-semibold text-foreground">{r.name}</h2>
          <p className="mt-0.5 text-xs text-muted">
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
            <span className="text-xs font-medium text-muted">{freshLabel}</span>
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-subtle">
            {Math.round(meanFresh * 100)}% freshness
          </p>
        </div>
      </div>

      <Stagger className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Sets" value={String(r.prescription.sets)} />
        <Stat label="Reps" value={String(r.prescription.reps)} />
        <Stat
          label="Weight"
          value={`${r.prescription.weight_kg}kg`}
          hint={r.prescription.source === "progression" ? `${progressArrow}from last` : "starting"}
          accent={r.prescription.source === "progression"}
        />
      </Stagger>

      {(r.last_session || r.personal_best) && (
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-3 text-xs">
          {r.last_session && (
            <div>
              <p className="text-[10px] uppercase text-subtle">Last session</p>
              <p className="mt-0.5 font-mono text-foreground">
                {r.last_session.reps} × {r.last_session.weight_kg}kg
                {r.last_session.rpe != null && (
                  <span className="ml-1 text-subtle">@ RPE {r.last_session.rpe}</span>
                )}
              </p>
              {r.last_session.date && (
                <p className="text-[10px] text-faint">{r.last_session.date}</p>
              )}
            </div>
          )}
          {r.personal_best && (
            <div>
              <p className="flex items-center gap-1 text-[10px] uppercase text-subtle">
                <TrendingUp className="h-2.5 w-2.5 text-emerald-500" /> Personal best
              </p>
              <p className="mt-0.5 font-mono text-foreground">
                ≈ {r.personal_best.estimated_1rm}kg <span className="text-subtle">1RM</span>
              </p>
              <p className="text-[10px] text-faint">
                {r.personal_best.reps} × {r.personal_best.weight_kg}kg
              </p>
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-sm text-muted">{data.rationale}</p>

      {!!r.cues?.length && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {r.cues.map((c) => (
            <li key={c} className="rounded-full bg-surface-2/80 px-2 py-0.5 text-[11px] text-muted">
              {c}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}>
          <Link
            href={`/workouts/new?exercise=${encodeURIComponent(r.exercise_id)}`}
            className="group inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
          >
            Start workout
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      </div>
    </motion.div>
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
    <StaggerItem
      className={`rounded-lg border border-border ${accent ? "bg-red-950/30" : "bg-surface/60"} px-3 py-2 text-center`}
    >
      <p className="text-[10px] uppercase tracking-wide text-subtle">{label}</p>
      <p className={`mt-0.5 font-mono text-lg ${accent ? "text-red-200" : "text-foreground"}`}>{value}</p>
      {hint && <p className="text-[10px] text-faint">{hint}</p>}
    </StaggerItem>
  );
}
