"use client";

import { Box, Check, ChevronDown, Dumbbell, PlayCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/core/store";

type Props = {
  name: string;
  result: unknown;
  onConfirm?: (tool: string, args: Record<string, unknown>) => void;
};

function Card({ children }: { children: ReactNode }) {
  return <div className="mr-4 space-y-2 rounded-lg border border-border bg-surface/80 p-3 text-xs">{children}</div>;
}

function ActionBtn({ onClick, primary, children }: { onClick: () => void; primary?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
        primary ? "bg-red-600 text-white hover:bg-red-500" : "bg-surface-2 text-foreground hover:bg-surface-2"
      }`}
    >
      {children}
    </button>
  );
}

function JsonBlock({ name, result }: { name: string; result: unknown }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mr-4 rounded-lg border border-border bg-surface/80 text-xs">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 text-muted">
        <span>Tool: {name}</span>
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap border-t border-border p-2 text-subtle">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

/** Renders coach tool results as actionable cards that deep-link into the app. */
export function ToolResultBlock({ name, result, onConfirm }: Props) {
  const router = useRouter();
  const openDemo = useAppStore((s) => s.openDemo);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = (result ?? {}) as Record<string, any>;

  // Write tools awaiting confirmation -> Confirm button (re-asks with confirm=true).
  if (r.status === "confirm_required") {
    const tool = (r.tool as string) ?? name;
    const args = (r.args as Record<string, unknown>) ?? {};
    return (
      <Card>
        <p className="text-amber-100">{r.message ?? "Confirm this action?"}</p>
        <ActionBtn onClick={() => onConfirm?.(tool, args)} primary>
          <Check className="h-3.5 w-3.5" /> Confirm
        </ActionBtn>
      </Card>
    );
  }

  if (name === "suggest_day_workout" && Array.isArray(r.exercises)) {
    const split = String(r.split ?? "workout").replace(/_/g, " ");
    const href = `/workouts/new?suggestion=${encodeURIComponent(JSON.stringify({ split: r.split, exercises: r.exercises }))}`;
    return (
      <Card>
        <p className="font-semibold capitalize text-foreground">{split} day</p>
        {r.rationale && <p className="text-muted">{r.rationale}</p>}
        <ActionBtn onClick={() => router.push(href)} primary>
          <Dumbbell className="h-3.5 w-3.5" /> Start this workout
        </ActionBtn>
      </Card>
    );
  }

  if (name === "lookup_exercise" && Array.isArray(r.exercises) && r.exercises.length > 0) {
    return (
      <Card>
        <p className="text-muted">Exercises — tap to watch a demo:</p>
        <div className="flex flex-wrap gap-1.5">
          {r.exercises.slice(0, 4).map((e: { id: string; name: string }) => (
            <ActionBtn key={e.id} onClick={() => openDemo(e.id)}>
              <PlayCircle className="h-3.5 w-3.5" /> {e.name}
            </ActionBtn>
          ))}
        </div>
      </Card>
    );
  }

  if (name === "suggest_next_set" && r.suggested) {
    const s = r.suggested as { reps?: number; weight_kg?: number | null; rpe?: number };
    return (
      <Card>
        <p className="font-semibold text-foreground">{r.name ?? "Suggested set"}</p>
        <p className="text-muted">
          {s.reps} reps × {s.weight_kg ?? "—"}kg @ RPE {s.rpe}
        </p>
        {r.rationale && <p className="text-subtle">{r.rationale}</p>}
        {r.exercise_id && (
          <ActionBtn onClick={() => openDemo(r.exercise_id)}>
            <PlayCircle className="h-3.5 w-3.5" /> Watch demo
          </ActionBtn>
        )}
      </Card>
    );
  }

  if (name === "get_recovery_tip" && r.tip) {
    const tip = typeof r.tip === "string" ? r.tip : (r.tip.fact ?? r.tip.tip ?? JSON.stringify(r.tip));
    return (
      <Card>
        <p className="text-muted">{tip}</p>
      </Card>
    );
  }

  if (name === "get_heatmap" && Object.keys(r).length > 0) {
    return (
      <Card>
        <p className="text-muted">Your muscle heatmap is ready.</p>
        <ActionBtn onClick={() => router.push("/avatar")}>
          <Box className="h-3.5 w-3.5" /> Open 3D arena
        </ActionBtn>
      </Card>
    );
  }

  return <JsonBlock name={name} result={result} />;
}
