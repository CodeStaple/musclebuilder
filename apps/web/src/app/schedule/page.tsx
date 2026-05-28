"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, startOfWeek, addDays } from "date-fns";
import { api } from "@/core/api-client";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function SchedulePage() {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartStr = format(weekStart, "yyyy-MM-dd");
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["schedule", weekStartStr],
    queryFn: () => api<{ plan: { entries: Array<{ weekday: number; kind: string; time_slot: string; exercises: unknown[] }> }; conflicts: Array<{ message: string }> }>(`/schedule/week?week_start=${weekStartStr}`),
  });

  const autoWeek = useMutation({
    mutationFn: () => api("/schedule/auto", { method: "POST", body: JSON.stringify({ week_start: weekStartStr, days_per_week: 4 }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule"] }),
  });

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Weekly Planner</h1>
        <button onClick={() => autoWeek.mutate()} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">AI Generate Week</button>
      </div>
      {(data?.conflicts || []).map((c, i) => (
        <div key={i} className="rounded-lg border border-amber-800 bg-amber-950/30 p-3 text-sm text-amber-200">{c.message}</div>
      ))}
      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((day, i) => {
          const entry = data?.plan?.entries?.find((e) => e.weekday === i);
          return (
            <div key={day} className="min-h-32 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <div className="mb-2 text-xs font-medium text-zinc-500">{day}</div>
              <div className={`rounded-lg p-2 text-xs ${entry?.kind === "rest" ? "bg-zinc-800 text-zinc-400" : "bg-red-900/40 text-red-200"}`}>
                {entry?.kind || "rest"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
