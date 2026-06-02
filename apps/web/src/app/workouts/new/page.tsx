"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeftRight, CheckCircle2, ChevronRight, Pause, Play, PlayCircle, Plus, RotateCcw, Sparkles } from "lucide-react";
import { api } from "@/core/api-client";
import { useAppStore } from "@/core/store";
import { invalidateAfterSet } from "@/core/invalidation";
import { useIsAuthed } from "@/core/useIsAuthed";
import { track } from "@/core/analytics";
import { AuthPrompt } from "@/components/AuthPrompt";
import { ExerciseQuickPickSheet } from "@/features/workouts/components/ExerciseQuickPickSheet";
import { PopularExerciseGrid } from "@/features/workouts/components/PopularExerciseGrid";
import { PlateCalculator } from "@/features/workouts/components/PlateCalculator";
import { NumberStepper } from "@/features/workouts/components/NumberStepper";
import { SessionLog } from "@/features/workouts/components/SessionLog";
import { ExerciseVideoSheet } from "@/features/workouts/components/ExerciseVideoSheet";
import { TodaySuggestionCard } from "@/features/schedule/components/TodaySuggestionCard";
import { PrCelebration, type PrInfo } from "@/features/dashboard/components/PrCelebration";
import { fireRestAlert } from "@/features/workouts/lib/restAlert";
import type { DisplayExercise, RawExercise } from "@/features/workouts/lib/exerciseDisplay";
import { toDisplayExercise } from "@/features/workouts/lib/exerciseDisplay";

type AddSetResponse = {
  set: { exercise_id: string; reps: number };
  pr: PrInfo | null;
  is_pr: boolean;
};

type ActiveExercise = {
  exercise: DisplayExercise;
  reps: number;
  weight_kg: number;
  rpe: number;
  set_index: number;
  last_set?: { reps: number; weight_kg: number; rpe: number };
};

export default function NewWorkoutPage() {
  return (
    <Suspense fallback={<div className="m-6 h-40 animate-pulse rounded-xl bg-surface" />}>
      <NewWorkoutContent />
    </Suspense>
  );
}

function NewWorkoutContent() {
  const router = useRouter();
  const search = useSearchParams();
  const qc = useQueryClient();
  const authed = useIsAuthed();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [celebratePr, setCelebratePr] = useState<PrInfo | null>(null);
  const [active, setActive] = useState<ActiveExercise | null>(null);

  const restTimer = useAppStore((s) => s.restTimerSeconds);
  const setRestTimer = useAppStore((s) => s.setRestTimerSeconds);
  const running = useAppStore((s) => s.restTimerRunning);
  const setRunning = useAppStore((s) => s.setRestTimerRunning);

  const { data: lastSets } = useQuery({
    queryKey: ["last-set", active?.exercise.id],
    queryFn: () =>
      api<Array<{ reps: number; weight_kg: number; rpe: number | null }>>(
        `/exercises/${active?.exercise.id}/last-sets?limit=1`,
      ),
    enabled: !!active && authed,
    retry: false,
  });

  useEffect(() => {
    if (!active || !lastSets?.length) return;
    const last = lastSets[0];
    setActive((prev) =>
      prev
        ? {
            ...prev,
            last_set: { reps: last.reps, weight_kg: last.weight_kg, rpe: last.rpe ?? prev.rpe },
            reps: prev.set_index === 0 ? last.reps : prev.reps,
            weight_kg: prev.set_index === 0 ? last.weight_kg : prev.weight_kg,
            rpe: prev.set_index === 0 ? last.rpe ?? prev.rpe : prev.rpe,
          }
        : prev,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSets, active?.exercise.id]);

  const startBlank = useMutation({
    mutationFn: () => api<{ id: string }>("/workouts", { method: "POST", body: JSON.stringify({}) }),
    onSuccess: (d) => {
      track("workout_started");
      setSessionId(d.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const startFromSuggestion = useMutation({
    mutationFn: (payload: { exercises: unknown[]; split: string }) =>
      api<{ session_id: string }>("/workouts/from-suggestion", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (d) => {
      track("workout_started", { source: "suggestion" });
      setSessionId(d.session_id);
      toast.success("Workout pre-loaded — start logging");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addSet = useMutation({
    mutationFn: () => {
      if (!sessionId || !active) throw new Error("No active exercise");
      return api<AddSetResponse>(`/workouts/${sessionId}/sets`, {
        method: "POST",
        body: JSON.stringify({
          exercise_id: active.exercise.id,
          set_index: active.set_index,
          reps: active.reps,
          weight_kg: active.weight_kg,
          rpe: active.rpe,
        }),
      });
    },
    onSuccess: (data) => {
      track("set_logged");
      if (data?.is_pr && data.pr) {
        setCelebratePr(data.pr);
        toast.success("New personal record!", { icon: "🏆" });
      } else {
        toast.success("Set logged");
      }
      invalidateAfterSet(qc, sessionId);
      setActive((prev) => (prev ? { ...prev, set_index: prev.set_index + 1 } : null));
      const rest = active?.exercise.defaults.rest_s ?? 90;
      setRunning(true);
      setRestTimer(rest);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const finish = useMutation({
    mutationFn: () => api(`/workouts/${sessionId}`, { method: "PATCH", body: JSON.stringify({}) }),
    onSuccess: () => {
      toast.success("Workout complete!");
      router.push("/workouts");
    },
  });

  const cancelEmpty = useMutation({
    mutationFn: () => api(`/workouts/${sessionId}`, { method: "DELETE" }),
    onSuccess: () => router.push("/workouts"),
  });

  useEffect(() => {
    if (sessionId || !authed) return;
    const suggestionRaw = search.get("suggestion");
    if (suggestionRaw) {
      try {
        const payload = JSON.parse(decodeURIComponent(suggestionRaw)) as { exercises: unknown[]; split?: string };
        if (Array.isArray(payload.exercises) && payload.exercises.length > 0) {
          startFromSuggestion.mutate({ exercises: payload.exercises, split: payload.split ?? "custom" });
          return;
        }
      } catch {
        /* ignore */
      }
    }
    const deeplinkId = search.get("exercise");
    const muscleId = search.get("muscle");
    const tempo = search.get("tempo");
    if (deeplinkId || muscleId) {
      (async () => {
        try {
          // Resolve a specific exercise, or the top exercise targeting a muscle.
          const ex = deeplinkId
            ? await api<RawExercise>(`/exercises/${encodeURIComponent(deeplinkId)}`)
            : (await api<RawExercise[]>(`/exercises?muscle=${encodeURIComponent(muscleId!)}&limit=1`))?.[0];
          if (!ex) return;
          const disp = toDisplayExercise(ex);
          startBlank.mutate(undefined, {
            onSuccess: (d) => {
              setSessionId(d.id);
              setActive({
                exercise: disp,
                reps: disp.defaults.reps,
                weight_kg: 20,
                rpe: disp.defaults.rpe,
                set_index: 0,
              });
              if (tempo) toast.message(`Target tempo: ${tempo}`);
            },
          });
        } catch {
          /* ignore unknown id/muscle */
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, authed]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const current = useAppStore.getState().restTimerSeconds;
      if (current <= 1) {
        setRunning(false);
        setRestTimer(0);
        fireRestAlert();
      } else setRestTimer(current - 1);
    }, 1000);
    return () => clearInterval(t);
  }, [running, setRestTimer, setRunning]);

  const pickExercise = useCallback((ex: DisplayExercise) => {
    setActive({
      exercise: ex,
      reps: ex.defaults.reps,
      weight_kg: 20,
      rpe: ex.defaults.rpe,
      set_index: 0,
    });
    setPickOpen(false);
  }, []);

  const oneRm = active ? active.weight_kg * (1 + active.reps / 30) : 0;

  if (!authed) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-bold">Log Workout</h1>
        <AuthPrompt title="Sign in to start logging" />
      </div>
    );
  }

  // --- No session yet: show suggestion + quick-start grid + browse ---
  if (!sessionId) {
    return (
      <div className="space-y-6 p-6 pb-24 max-w-2xl">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-red-500">Train</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">Log Workout</h1>
          <p className="mt-1.5 text-sm text-muted">Pick where to start — we&apos;ll pre-fill sets from your last session.</p>
        </div>

        <TodaySuggestionCard />

        <PopularExerciseGrid onPick={(ex) => {
          startBlank.mutate(undefined, {
            onSuccess: (d) => {
              setSessionId(d.id);
              setActive({
                exercise: ex,
                reps: ex.defaults.reps,
                weight_kg: 20,
                rpe: ex.defaults.rpe,
                set_index: 0,
              });
            },
          });
        }} onMore={() => {
          setPickOpen(true);
          if (!sessionId && !startBlank.isPending) startBlank.mutate();
        }} />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => startBlank.mutate()}
            disabled={startBlank.isPending}
            className="group flex items-center gap-3 rounded-2xl border border-border bg-surface/60 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-red-700/60 hover:bg-surface disabled:opacity-60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-foreground transition-colors group-hover:bg-red-600 group-hover:text-white">
              <Plus className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">Blank session</span>
              <span className="block text-xs text-subtle">Build it as you go</span>
            </span>
          </button>
          <Link
            href="/schedule"
            className="group flex items-center gap-3 rounded-2xl border border-border bg-surface/60 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-red-700/60 hover:bg-surface"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-foreground transition-colors group-hover:bg-red-600 group-hover:text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">Weekly plan</span>
              <span className="block text-xs text-subtle">See your schedule</span>
            </span>
          </Link>
        </div>

        <ExerciseQuickPickSheet
          open={pickOpen}
          onClose={() => setPickOpen(false)}
          onSelect={(ex) => {
            if (!sessionId) {
              startBlank.mutate(undefined, {
                onSuccess: (d) => {
                  setSessionId(d.id);
                  setActive({
                    exercise: ex,
                    reps: ex.defaults.reps,
                    weight_kg: 20,
                    rpe: ex.defaults.rpe,
                    set_index: 0,
                  });
                },
              });
            } else {
              pickExercise(ex);
            }
          }}
        />
      </div>
    );
  }

  // --- In a session: full logger ---
  return (
    <div className="space-y-4 p-4 pb-32 max-w-2xl">
      <PrCelebration pr={celebratePr} onDone={() => setCelebratePr(null)} />
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Active workout</h1>
        <button
          type="button"
          onClick={() => cancelEmpty.mutate()}
          className="text-xs text-subtle hover:text-red-400"
        >
          Cancel session
        </button>
      </div>

      {/* Active exercise card */}
      {active ? (
        <div className="space-y-3 rounded-xl border border-border bg-surface/70 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-subtle">
                {active.exercise.muscle_group} · set {active.set_index + 1} / {active.exercise.defaults.sets}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-foreground">{active.exercise.name}</h2>
              <p className="text-xs text-subtle">{active.exercise.muscles.join(" · ")}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-foreground hover:bg-surface-2"
                aria-label="Watch demo"
                title="Watch demo"
              >
                <PlayCircle className="inline h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPickOpen(true)}
                className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs text-foreground hover:bg-surface-2"
              >
                <ArrowLeftRight className="mr-1 inline h-3 w-3" />
                Swap
              </button>
            </div>
          </div>

          {active.exercise.cues.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-[11px] text-muted">
              {active.exercise.cues.map((c) => (
                <li key={c} className="rounded-full bg-surface-2 px-2 py-0.5">{c}</li>
              ))}
            </ul>
          )}

          {active.last_set && (
            <button
              type="button"
              onClick={() =>
                setActive((p) =>
                  p && p.last_set
                    ? { ...p, reps: p.last_set.reps, weight_kg: p.last_set.weight_kg, rpe: p.last_set.rpe }
                    : p,
                )
              }
              className="flex w-full items-center justify-between rounded-lg border border-dashed border-border-strong px-3 py-2 text-xs text-muted hover:border-border-strong"
            >
              <span>
                Last time: {active.last_set.reps} × {active.last_set.weight_kg}kg @ RPE {active.last_set.rpe}
              </span>
              <RotateCcw className="h-3 w-3" />
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <NumberStepper
              label="Reps"
              value={active.reps}
              onChange={(v) => setActive((p) => (p ? { ...p, reps: v } : p))}
              step={1}
              min={1}
              max={50}
            />
            <NumberStepper
              label="Weight"
              value={active.weight_kg}
              onChange={(v) => setActive((p) => (p ? { ...p, weight_kg: v } : p))}
              step={2.5}
              min={0}
              max={500}
              unit="kg"
            />
            <NumberStepper
              label="RPE"
              value={active.rpe}
              onChange={(v) => setActive((p) => (p ? { ...p, rpe: v } : p))}
              step={0.5}
              min={1}
              max={10}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-subtle">
            <span>Est. 1RM: <span className="font-mono text-muted">{oneRm.toFixed(1)} kg</span></span>
            <span>Rest: <span className="font-mono text-muted">{active.exercise.defaults.rest_s}s</span></span>
          </div>

          {active.exercise.equipment === "barbell" && (
            <PlateCalculator targetKg={active.weight_kg} />
          )}

          <button
            type="button"
            onClick={() => addSet.mutate()}
            disabled={addSet.isPending}
            className="w-full rounded-lg bg-red-600 py-3 font-medium text-white hover:bg-red-500 disabled:opacity-60"
          >
            <CheckCircle2 className="mr-2 inline h-4 w-4" />
            {addSet.isPending ? "Logging…" : `Log set #${active.set_index + 1}`}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPickOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border border-dashed border-border-strong bg-surface/50 p-4 text-left hover:border-red-700"
        >
          <span>
            <span className="block text-sm font-medium text-foreground">Pick an exercise</span>
            <span className="mt-0.5 block text-xs text-subtle">Choose from 50+ exercises or your recent picks.</span>
          </span>
          <ChevronRight className="h-5 w-5 text-subtle" />
        </button>
      )}

      {/* Rest timer */}
      {running && (
        <div className="flex items-center justify-between rounded-xl border border-amber-900/40 bg-amber-950/30 px-4 py-3" aria-live="polite">
          <span className="text-sm text-amber-200">Rest</span>
          <span className="font-mono text-2xl text-amber-200">{restTimer}s</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setRunning(false)}
              className="rounded bg-surface-2 p-2 text-muted"
              aria-label="Pause"
            >
              <Pause className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRestTimer(0);
                setRunning(false);
              }}
              className="rounded bg-surface-2 p-2 text-muted"
              aria-label="Skip"
            >
              <Play className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* In-session log */}
      <SessionLog sessionId={sessionId} />

      {/* Footer actions */}
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button
          type="button"
          onClick={() => setPickOpen(true)}
          className="rounded-lg border border-border-strong py-3 text-sm text-foreground hover:border-red-700"
        >
          <Plus className="mr-2 inline h-4 w-4" />
          Add exercise
        </button>
        <button
          type="button"
          onClick={() => finish.mutate()}
          disabled={finish.isPending}
          className="rounded-lg bg-emerald-700 py-3 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-60"
        >
          Finish workout
        </button>
      </div>

      <ExerciseQuickPickSheet
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        onSelect={pickExercise}
      />

      {active && (
        <ExerciseVideoSheet
          open={videoOpen}
          onClose={() => setVideoOpen(false)}
          exerciseId={active.exercise.id}
          exerciseName={active.exercise.name}
          muscles={active.exercise.muscles}
          equipment={active.exercise.equipment}
          cues={active.exercise.cues}
        />
      )}
    </div>
  );
}
