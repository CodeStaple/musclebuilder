"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/core/api-client";

type SetRow = { set_index: number; exercise_id: string; reps: number; weight_kg: number; rpe: number | null };
type Session = { id: string; started_at: string; finished_at: string | null };

const labelize = (id: string) => id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function WorkoutEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: session } = useQuery({
    queryKey: ["workout", id, "meta"],
    queryFn: () => api<Session>(`/workouts/${id}`),
  });

  const { data: sets, isLoading } = useQuery({
    queryKey: ["workout", id, "sets"],
    queryFn: () => api<SetRow[]>(`/workouts/${id}/sets`),
  });

  const deleteSet = useMutation({
    mutationFn: (setIndex: number) => api(`/workouts/${id}/sets/${setIndex}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Set removed");
      qc.invalidateQueries({ queryKey: ["workout", id, "sets"] });
      qc.invalidateQueries({ queryKey: ["heatmap"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteSession = useMutation({
    mutationFn: () => api(`/workouts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Session deleted");
      qc.invalidateQueries({ queryKey: ["workouts"] });
      qc.invalidateQueries({ queryKey: ["heatmap"] });
      router.push("/workouts");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmDeleteSession = () => {
    const count = sets?.length ?? 0;
    const msg = count
      ? `Delete this session and its ${count} set(s)? This cannot be undone.`
      : "Delete this empty session?";
    if (window.confirm(msg)) deleteSession.mutate();
  };

  const inProgress = session && !session.finished_at;

  if (isLoading) return <div className="p-6 animate-pulse h-40 bg-zinc-900 rounded-xl" />;

  return (
    <div className="space-y-4 p-6 max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/workouts" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white">
          <ArrowLeft className="h-3 w-3" />
          Workouts
        </Link>
        <div className="flex items-center gap-2">
          {inProgress && (
            <Link
              href="/workouts/new"
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
            >
              Continue logging
            </Link>
          )}
          <button
            type="button"
            onClick={confirmDeleteSession}
            disabled={deleteSession.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-red-700 hover:text-red-300 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleteSession.isPending ? "Deleting…" : "Delete session"}
          </button>
        </div>
      </div>

      <div>
        <h1 className="text-xl font-bold">Workout session</h1>
        {session && (
          <p className="mt-1 text-xs text-zinc-500">
            {new Date(session.started_at).toLocaleString()} ·{" "}
            <span className={inProgress ? "text-amber-300" : "text-emerald-400"}>
              {inProgress ? "In progress" : "Complete"}
            </span>
          </p>
        )}
      </div>

      {(sets?.length ?? 0) === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
          No sets logged. {inProgress && "Tap Continue logging to add sets, or delete this session."}
        </div>
      ) : (
        <ul className="space-y-2">
          {(sets ?? []).map((s) => (
            <li key={s.set_index} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-sm text-zinc-300">
                <span className="font-mono text-xs text-zinc-500 mr-2">#{s.set_index + 1}</span>
                {labelize(s.exercise_id)} — {s.reps}×{s.weight_kg}kg
                {s.rpe != null && <span className="text-zinc-500"> @ RPE {s.rpe}</span>}
              </span>
              <button
                type="button"
                onClick={() => deleteSet.mutate(s.set_index)}
                className="rounded p-1 text-zinc-500 hover:text-red-400"
                aria-label="Delete set"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
