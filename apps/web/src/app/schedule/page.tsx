"use client";

import { useQuery } from "@tanstack/react-query";
import { format, startOfWeek } from "date-fns";
import { api } from "@/core/api-client";
import { ScheduleTemplatePicker } from "@/features/schedule/components/ScheduleTemplatePicker";
import { TodaySuggestionCard } from "@/features/schedule/components/TodaySuggestionCard";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function SchedulePage() {
  const weekStartStr = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const { data } = useQuery({
    queryKey: ["schedule", weekStartStr],
    queryFn: () =>
      api<{
        plan: { entries: Array<{ weekday: number; kind: string }> };
        conflicts: Array<{ message: string }>;
      }>(`/schedule/week?week_start=${weekStartStr}`),
  });

  const hasPlan = (data?.plan?.entries?.length ?? 0) > 0;

  return (
    <div className="space-y-6 p-6 pb-24">
      <h1 className="text-2xl font-bold">Weekly Planner</h1>

      <TodaySuggestionCard />

      {!hasPlan && (
        <div className="rounded-xl border border-dashed border-zinc-700 p-4">
          <p className="text-sm text-zinc-400">No plan yet — pick a template below.</p>
        </div>
      )}

      {(data?.conflicts || []).map((c, i) => (
        <div key={i} className="rounded-lg border border-amber-800 bg-amber-950/30 p-3 text-sm text-amber-200">
          {c.message}
        </div>
      ))}

      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((day, i) => {
          const entry = data?.plan?.entries?.find((e) => e.weekday === i);
          return (
            <div key={day} className="min-h-24 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2">
              <div className="mb-1 text-xs font-medium text-zinc-500">{day}</div>
              <div
                className={`rounded-lg p-2 text-xs capitalize ${entry?.kind === "rest" ? "bg-zinc-800 text-zinc-400" : "bg-red-900/40 text-red-200"}`}
              >
                {entry?.kind || "rest"}
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-zinc-400">Quick-start templates</h2>
        <ScheduleTemplatePicker />
      </div>
    </div>
  );
}
