"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Dumbbell, Plus, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { AuthPrompt } from "@/components/AuthPrompt";
import { TodaySuggestionCard } from "@/features/schedule/components/TodaySuggestionCard";
import { PopularExerciseGrid } from "@/features/workouts/components/PopularExerciseGrid";

type Session = {
  id: string;
  started_at: string;
  finished_at: string | null;
};

type SetRow = {
  set_index: number;
  exercise_id: string;
  reps: number;
  weight_kg: number;
};

const labelize = (id: string) =>
  id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function SessionCard({ s, onDelete }: { s: Session; onDelete: (id: string) => void }) {
  const { data: sets } = useQuery({
    queryKey: ["workout", s.id, "sets-summary"],
    queryFn: () => api<SetRow[]>(`/workouts/${s.id}/sets`),
    staleTime: 60_000,
  });

  const distinct = Array.from(new Set((sets ?? []).map((x) => x.exercise_id)));
  const volume = (sets ?? []).reduce((acc, x) => acc + x.reps * x.weight_kg, 0);
  const inProgress = !s.finished_at;
  const isEmpty = (sets?.length ?? 0) === 0;

  return (
    <div className="group relative rounded-xl border border-zinc-800 bg-zinc-900/60 transition hover:border-red-800">
      <Link href={`/workouts/${s.id}`} className="block p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-white">
              {new Date(s.started_at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
            </p>
            <p className="text-xs text-zinc-500">
              {formatDistanceToNow(new Date(s.started_at), { addSuffix: true })}
            </p>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${
              inProgress ? "bg-amber-900/40 text-amber-200" : "bg-emerald-900/40 text-emerald-200"
            }`}
          >
            {inProgress ? "in progress" : "complete"}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {distinct.length === 0 ? (
            <span className="text-xs text-zinc-500">No sets logged</span>
          ) : (
            distinct.slice(0, 4).map((eid) => (
              <span key={eid} className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                {labelize(eid)}
              </span>
            ))
          )}
          {distinct.length > 4 && (
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">
              +{distinct.length - 4}
            </span>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
          <span>{sets?.length ?? 0} sets</span>
          <span className="font-mono">{volume.toFixed(0)} kg volume</span>
        </div>
      </Link>
      {inProgress && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const msg = isEmpty
              ? "Delete this empty session?"
              : `Delete this session and its ${sets?.length} set(s)? This cannot be undone.`;
            if (window.confirm(msg)) onDelete(s.id);
          }}
          className="absolute right-2 top-2 rounded-lg bg-zinc-900/80 p-1.5 text-zinc-400 opacity-0 ring-1 ring-zinc-700 transition group-hover:opacity-100 focus:opacity-100 hover:text-red-400"
          aria-label="Delete in-progress session"
          title="Delete session"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export default function WorkoutsPage() {
  const authed = useIsAuthed();
  const qc = useQueryClient();
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["workouts"],
    queryFn: () => api<Session[]>("/workouts"),
    enabled: authed,
  });

  const ordered = (sessions ?? [])
    .slice()
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());

  const inProgress = ordered.find((s) => !s.finished_at);

  const deleteSession = useMutation({
    mutationFn: (id: string) => api(`/workouts/${id}`, { method: "DELETE" }),
    onMutate: (id) => setPendingDelete(id),
    onSuccess: () => {
      toast.success("Session deleted");
      qc.invalidateQueries({ queryKey: ["workouts"] });
      qc.invalidateQueries({ queryKey: ["heatmap"] });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setPendingDelete(null),
  });

  const handleDelete = (id: string) => deleteSession.mutate(id);

  const discardInProgress = () => {
    if (!inProgress) return;
    if (window.confirm("Discard this in-progress session? Sets you logged will be removed.")) {
      handleDelete(inProgress.id);
    }
  };

  return (
    <div className="space-y-6 p-6 pb-24 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Workouts</h1>
        <Link
          href="/workouts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          <Plus className="h-4 w-4" />
          New workout
        </Link>
      </div>

      {!authed && <AuthPrompt title="Sign in to see your workouts" />}

      {authed && (
        <>
          {inProgress && (
            <div className="flex items-stretch gap-2">
              <Link
                href="/workouts/new"
                className="flex-1 rounded-xl border border-amber-900/50 bg-amber-950/30 p-4 hover:border-amber-700"
              >
                <p className="text-xs font-medium uppercase text-amber-300">Continue session</p>
                <p className="mt-1 text-sm text-zinc-200">
                  Started {formatDistanceToNow(new Date(inProgress.started_at), { addSuffix: true })}.
                </p>
              </Link>
              <button
                type="button"
                onClick={discardInProgress}
                disabled={deleteSession.isPending}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 px-3 text-xs text-zinc-400 hover:border-red-700 hover:text-red-300 disabled:opacity-50"
                aria-label="Discard in-progress session"
                title="Discard session"
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden sm:inline">Discard</span>
              </button>
            </div>
          )}

          <TodaySuggestionCard />

          <PopularExerciseGrid
            onPick={() => {
              window.location.href = "/workouts/new";
            }}
            onMore={() => {
              window.location.href = "/workouts/new";
            }}
          />

          <div className="space-y-2">
            <h2 className="text-sm font-medium text-zinc-300">History</h2>
            {isLoading ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-28 animate-pulse rounded-xl bg-zinc-900" />
                ))}
              </div>
            ) : ordered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-700 p-6 text-center">
                <Dumbbell className="mx-auto h-8 w-8 text-zinc-600" />
                <p className="mt-2 text-sm text-zinc-300">No workouts yet</p>
                <p className="text-xs text-zinc-500">Tap an exercise above or start a blank session.</p>
                <Link
                  href="/workouts/new"
                  className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-xs text-white"
                >
                  Log your first workout
                </Link>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {ordered.map((s) => (
                  <div key={s.id} className={pendingDelete === s.id ? "opacity-50 pointer-events-none" : ""}>
                    <SessionCard s={s} onDelete={handleDelete} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
