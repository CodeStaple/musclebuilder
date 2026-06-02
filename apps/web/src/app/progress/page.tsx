"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/core/api-client";
import { invalidateAfterReadiness } from "@/core/invalidation";
import { useAppStore } from "@/core/store";
import { useIsAuthed } from "@/core/useIsAuthed";
import { AuthPrompt } from "@/components/AuthPrompt";
import { Stagger, StaggerItem, motion } from "@/components/motion";

type Volume = {
  total_sets: number;
  per_muscle: Record<string, { actual: number; target: number; pct: number }>;
};

type PR = { exercise_id: string; name: string; weight_kg: number; reps: number; e1rm: number; achieved_at: string };

type E1rmPoint = { date: string; e1rm: number };

function VolumeChart() {
  const { data } = useQuery({
    queryKey: ["analytics", "volume"],
    queryFn: () => api<Volume>("/analytics/volume"),
    retry: false,
  });
  const rows = Object.entries(data?.per_muscle ?? {})
    .map(([muscle, v]) => ({ muscle: muscle.replace(/_/g, " "), actual: v.actual, target: Math.round(v.target) }))
    .sort((a, b) => b.actual - a.actual)
    .slice(0, 8);

  return (
    <div className="rounded-2xl border border-border bg-surface/50 p-4">
      <h2 className="mb-3 text-sm font-medium text-muted">Weekly volume vs target</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-subtle">No sets logged in the last 7 days.</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey="muscle" tick={{ fontSize: 10, fill: "#a1a1aa" }} interval={0} angle={-30} textAnchor="end" height={60} />
            <YAxis tick={{ fontSize: 10, fill: "#a1a1aa" }} />
            <Tooltip contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="target" fill="#3f3f46" radius={[4, 4, 0, 0]} />
            <Bar dataKey="actual" fill="#22d3ee" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function E1rmChart() {
  const openDemo = useAppStore((s) => s.openDemo);
  const openCoachWith = useAppStore((s) => s.openCoachWith);
  // Use the user's most recent PR exercise as the default lift to chart.
  const { data: prs } = useQuery({
    queryKey: ["analytics", "prs"],
    queryFn: () => api<PR[]>("/analytics/prs"),
    retry: false,
  });
  const exerciseId = prs?.[0]?.exercise_id;
  const { data } = useQuery({
    queryKey: ["analytics", "e1rm", exerciseId],
    queryFn: () => api<{ name: string; series: E1rmPoint[] }>(`/analytics/e1rm/${exerciseId}`),
    enabled: !!exerciseId,
    retry: false,
  });

  return (
    <div className="rounded-2xl border border-border bg-surface/50 p-4">
      <h2 className="mb-3 text-sm font-medium text-muted">
        Estimated 1RM{data?.name ? ` · ${data.name}` : ""}
      </h2>
      {!exerciseId || !data?.series?.length ? (
        <p className="text-xs text-subtle">Log a few sessions of a lift to see your strength curve.</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data.series}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#a1a1aa" }} />
            <YAxis tick={{ fontSize: 10, fill: "#a1a1aa" }} domain={["auto", "auto"]} />
            <Tooltip contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 8, fontSize: 12 }} />
            <Line type="monotone" dataKey="e1rm" stroke="#f97316" strokeWidth={2} dot={{ r: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
      {exerciseId && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => openDemo(exerciseId)}
            className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs text-foreground hover:bg-surface-2"
          >
            Watch demo
          </button>
          <button
            type="button"
            onClick={() => openCoachWith(`How can I keep progressing on ${data?.name ?? exerciseId}?`, { exercise: exerciseId })}
            className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs text-foreground hover:bg-surface-2"
          >
            Ask coach about this lift
          </button>
        </div>
      )}
    </div>
  );
}

function CheckinForm() {
  const qc = useQueryClient();
  const [energy, setEnergy] = useState(7);
  const [sleep, setSleep] = useState(7.5);
  const [mood, setMood] = useState(8);

  const save = useMutation({
    mutationFn: () =>
      api("/checkin", {
        method: "POST",
        body: JSON.stringify({ energy, sleep_hours: sleep, mood, soreness: {} }),
      }),
    onSuccess: () => {
      toast.success("Check-in saved");
      invalidateAfterReadiness(qc);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-2xl border border-border bg-surface/50 p-4">
      <h2 className="mb-3 text-sm font-medium text-muted">Daily check-in</h2>
      <div className="grid grid-cols-3 gap-3">
        <label className="text-xs text-muted">
          Energy: {energy}
          <input type="range" min={1} max={10} value={energy} onChange={(e) => setEnergy(+e.target.value)} className="mt-1 w-full" />
        </label>
        <label className="text-xs text-muted">
          Sleep (hrs)
          <input
            type="number"
            step={0.5}
            value={sleep}
            onChange={(e) => setSleep(+e.target.value)}
            className="mt-1 w-full rounded bg-surface p-2 text-foreground"
          />
        </label>
        <label className="text-xs text-muted">
          Mood: {mood}
          <input type="range" min={1} max={10} value={mood} onChange={(e) => setMood(+e.target.value)} className="mt-1 w-full" />
        </label>
      </div>
      <motion.button
        type="button"
        onClick={() => save.mutate()}
        disabled={save.isPending}
        whileHover={save.isPending ? undefined : { y: -2 }}
        whileTap={save.isPending ? undefined : { scale: 0.96 }}
        animate={save.isPending ? { opacity: [1, 0.6, 1] } : { opacity: 1 }}
        transition={save.isPending ? { duration: 1, repeat: Infinity } : undefined}
        className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-500 disabled:opacity-60"
      >
        {save.isPending ? "Saving…" : "Save check-in"}
      </motion.button>
    </div>
  );
}

export default function ProgressPage() {
  const authed = useIsAuthed();
  if (!authed) {
    return (
      <div className="p-6">
        <AuthPrompt title="Sign in to track your progress." />
      </div>
    );
  }
  return (
    <Stagger className="space-y-6 p-6 pb-24">
      <StaggerItem>
        <h1 className="text-2xl font-bold text-foreground">Progress</h1>
      </StaggerItem>
      <StaggerItem className="grid gap-4 lg:grid-cols-2">
        <VolumeChart />
        <E1rmChart />
      </StaggerItem>
      <StaggerItem>
        <CheckinForm />
      </StaggerItem>
    </Stagger>
  );
}
