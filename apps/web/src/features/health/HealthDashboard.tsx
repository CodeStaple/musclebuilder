"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";
import { useDemoMode } from "@/core/useDemoMode";
import { ManualHealthSync } from "./ManualHealthSync";

type Summary = {
  range: string;
  metrics: Record<string, { avg: number | null; count: number }>;
};

type Point = { value: number; recorded_at: string };

function Sparkline({ points, color }: { points: Point[]; color: string }) {
  if (!points.length) return <div className="h-10 text-xs text-zinc-600">No data</div>;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals) || 1;
  const w = 120;
  const h = 36;
  const d = vals
    .map((v, i) => {
      const x = (i / Math.max(vals.length - 1, 1)) * w;
      const y = h - ((v - min) / (max - min || 1)) * h;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-10 w-full">
      <path d={d} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}

const METRICS = [
  { key: "steps", label: "Steps", color: "#22d3ee" },
  { key: "sleep_hours", label: "Sleep", color: "#a78bfa" },
  { key: "hrv", label: "HRV", color: "#f472b6" },
  { key: "vo2max", label: "VO₂", color: "#4ade80" },
  { key: "resting_hr", label: "Resting HR", color: "#fb923c" },
  { key: "body_mass", label: "Weight", color: "#facc15" },
] as const;

export function HealthDashboard() {
  const isDemo = useDemoMode();
  const { data: summary } = useQuery({
    queryKey: ["health-summary"],
    queryFn: () => api<Summary>("/health/summary?range=7d"),
    enabled: !isDemo,
  });

  const pairing = useMutation({
    mutationFn: () => api<{ code: string; expires_at: string }>("/health/pairing-code", { method: "POST" }),
    onSuccess: () => track("ios_pair_succeeded"),
  });

  const hasLive = METRICS.some((m) => (summary?.metrics[m.key]?.count ?? 0) > 0);

  return (
    <div className="space-y-6">
      {!isDemo && <ManualHealthSync />}

      {!hasLive && !isDemo && (
        <div className="rounded-xl border border-cyan-900/50 bg-cyan-950/20 p-4">
          <h2 className="font-medium text-cyan-300">Optional: Connect iPhone</h2>
          <p className="mt-1 text-sm text-zinc-400">
            For automatic sync, install the MuscleBuilder Health companion and enter a pairing code. Manual sync above works without it.
          </p>
          <button
            type="button"
            onClick={() => pairing.mutate()}
            className="mt-3 rounded-lg bg-cyan-700 px-4 py-2 text-sm text-white"
          >
            Generate pairing code
          </button>
          {pairing.data && (
            <p className="mt-3 font-mono text-2xl tracking-widest text-white" aria-live="polite">
              {pairing.data.code}
            </p>
          )}
          <p className="mt-2 text-xs text-zinc-500">Deep link: musclebuilder://pair</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {METRICS.map((m) => (
          <MetricCard key={m.key} metricKey={m.key} label={m.label} color={m.color} summary={summary} isDemo={isDemo} />
        ))}
      </div>
    </div>
  );
}

function MetricCard({
  metricKey,
  label,
  color,
  summary,
  isDemo,
}: {
  metricKey: string;
  label: string;
  color: string;
  summary?: Summary;
  isDemo: boolean;
}) {
  const { data: series } = useQuery({
    queryKey: ["health-ts", metricKey],
    queryFn: () => api<Point[]>(`/health/timeseries?type=${metricKey}`),
    enabled: !isDemo,
  });
  const avg = summary?.metrics[metricKey]?.avg;
  const demoPoints: Point[] = Array.from({ length: 14 }, (_, i) => ({
    value: 50 + Math.sin(i) * 10,
    recorded_at: new Date(Date.now() - i * 86400000).toISOString(),
  }));

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="font-mono text-xl text-white">{avg != null ? avg.toFixed(1) : isDemo ? "—" : "—"}</p>
      <Sparkline points={isDemo ? demoPoints.reverse() : series ?? []} color={color} />
    </div>
  );
}
