"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { api } from "@/core/api-client";
import { useAppStore } from "@/core/store";

export default function NewWorkoutPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState("bench_press");
  const [reps, setReps] = useState(10);
  const [weight, setWeight] = useState(60);
  const [rpe, setRpe] = useState(8);
  const [setIndex, setSetIndex] = useState(0);
  const restTimer = useAppStore((s) => s.restTimerSeconds);
  const setRestTimer = useAppStore((s) => s.setRestTimerSeconds);
  const running = useAppStore((s) => s.restTimerRunning);
  const setRunning = useAppStore((s) => s.setRestTimerRunning);

  const { data: exercises } = useQuery({
    queryKey: ["exercises"],
    queryFn: () => api<Array<{ id: string; name: string }>>("/exercises"),
  });

  const start = useMutation({
    mutationFn: () => api<{ id: string }>("/workouts", { method: "POST", body: JSON.stringify({}) }),
    onSuccess: (d) => setSessionId(d.id),
  });

  const addSet = useMutation({
    mutationFn: () =>
      api(`/workouts/${sessionId}/sets`, {
        method: "POST",
        body: JSON.stringify({ exercise_id: exerciseId, set_index: setIndex, reps, weight_kg: weight, rpe }),
      }),
    onSuccess: () => {
      setSetIndex((i) => i + 1);
      setRunning(true);
      setRestTimer(90);
      toast.success("Set logged!");
      qc.invalidateQueries({ queryKey: ["heatmap"] });
    },
  });

  const finish = useMutation({
    mutationFn: () => api(`/workouts/${sessionId}`, { method: "PATCH", body: JSON.stringify({}) }),
    onSuccess: () => { toast.success("Workout complete!"); router.push("/"); },
  });

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const current = useAppStore.getState().restTimerSeconds;
      if (current <= 1) {
        setRunning(false);
        new Audio("/beep.mp3").play().catch(() => {});
        setRestTimer(0);
      } else {
        setRestTimer(current - 1);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [running, setRestTimer, setRunning]);

  const oneRm = weight * (1 + reps / 30);

  return (
    <div className="p-6 max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">Log Workout</h1>
      {!sessionId ? (
        <button onClick={() => start.mutate()} className="w-full rounded-lg bg-red-600 py-3 text-white">Start Session</button>
      ) : (
        <>
          <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)} className="w-full rounded-lg bg-zinc-900 p-3 text-white">
            {(exercises || [{ id: "bench_press", name: "Bench Press" }]).map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" value={reps} onChange={(e) => setReps(+e.target.value)} className="rounded-lg bg-zinc-900 p-3 text-white" placeholder="Reps" />
            <input type="number" value={weight} onChange={(e) => setWeight(+e.target.value)} className="rounded-lg bg-zinc-900 p-3 text-white" placeholder="kg" />
            <input type="number" value={rpe} onChange={(e) => setRpe(+e.target.value)} className="rounded-lg bg-zinc-900 p-3 text-white" placeholder="RPE" />
          </div>
          <p className="text-sm text-zinc-400">Est. 1RM: {oneRm.toFixed(1)} kg</p>
          {running && <div className="rounded-lg bg-zinc-800 p-4 text-center text-2xl font-mono text-red-400">{restTimer}s rest</div>}
          <button onClick={() => addSet.mutate()} className="w-full rounded-lg bg-red-600 py-3 text-white">Log Set #{setIndex + 1}</button>
          <button onClick={() => finish.mutate()} className="w-full rounded-lg border border-zinc-700 py-3 text-zinc-300">Finish Workout</button>
        </>
      )}
    </div>
  );
}
