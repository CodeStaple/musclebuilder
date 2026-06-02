"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/core/api-client";

type SetRow = {
  set_index: number;
  exercise_id: string;
  reps: number;
  weight_kg: number;
  rpe: number | null;
};

const labelize = (id: string) =>
  id
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function SessionLog({ sessionId }: { sessionId: string }) {
  const qc = useQueryClient();
  const { data: sets, isLoading } = useQuery({
    queryKey: ["workout", sessionId, "sets"],
    queryFn: () => api<SetRow[]>(`/workouts/${sessionId}/sets`),
    refetchOnWindowFocus: false,
  });

  const remove = useMutation({
    mutationFn: (setIndex: number) => api(`/workouts/${sessionId}/sets/${setIndex}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Set removed");
      qc.invalidateQueries({ queryKey: ["workout", sessionId, "sets"] });
      qc.invalidateQueries({ queryKey: ["heatmap"] });
    },
  });

  if (isLoading) {
    return <div className="h-12 animate-pulse rounded-lg bg-surface" />;
  }

  if (!sets || sets.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-subtle">
        No sets logged yet — your first set will show up here.
      </div>
    );
  }

  const grouped: Record<string, SetRow[]> = {};
  for (const s of sets) {
    grouped[s.exercise_id] = grouped[s.exercise_id] ?? [];
    grouped[s.exercise_id].push(s);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-subtle">
        <span>{sets.length} sets · {Object.keys(grouped).length} exercise(s)</span>
        <span className="font-mono">
          {sets.reduce((acc, s) => acc + s.reps * s.weight_kg, 0).toFixed(0)} kg volume
        </span>
      </div>
      {Object.entries(grouped).map(([eid, group]) => (
        <div key={eid} className="rounded-lg border border-border bg-surface/60">
          <p className="border-b border-border px-3 py-2 text-sm font-medium text-foreground">{labelize(eid)}</p>
          <ul className="divide-y divide-border">
            {group.map((s) => (
              <li key={s.set_index} className="flex items-center justify-between px-3 py-2 text-sm text-muted">
                <span className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono text-xs text-subtle">#{s.set_index + 1}</span>
                  <span>
                    {s.reps} × {s.weight_kg}kg
                  </span>
                  {s.rpe != null && <span className="text-xs text-subtle">@ RPE {s.rpe}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => remove.mutate(s.set_index)}
                  className="rounded p-1 text-subtle hover:text-red-400"
                  aria-label="Remove set"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
