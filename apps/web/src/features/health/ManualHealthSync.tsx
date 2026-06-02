"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { manualHealthTodaySchema } from "@musclebuilder/shared";
import type { z } from "zod";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";
import { invalidateAfterReadiness } from "@/core/invalidation";

type TodayForm = z.infer<typeof manualHealthTodaySchema>;

const FIELDS: Array<{ key: keyof TodayForm; label: string; placeholder: string; step?: string }> = [
  { key: "steps", label: "Steps", placeholder: "8500" },
  { key: "sleep_hours", label: "Sleep (hours)", placeholder: "7.5", step: "0.1" },
  { key: "body_mass", label: "Weight (kg)", placeholder: "78", step: "0.1" },
  { key: "resting_hr", label: "Resting HR", placeholder: "58" },
  { key: "hrv", label: "HRV (ms)", placeholder: "45", step: "0.1" },
  { key: "vo2max", label: "VO₂ max", placeholder: "42", step: "0.1" },
];

export function ManualHealthSync() {
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(true);

  const form = useForm<TodayForm>({
    resolver: zodResolver(manualHealthTodaySchema),
    defaultValues: {},
  });

  const sync = useMutation({
    mutationFn: (data: TodayForm) => {
      const payload: Record<string, number | string> = {};
      for (const f of FIELDS) {
        const v = data[f.key];
        if (typeof v === "number" && !Number.isNaN(v)) {
          payload[f.key] = v;
        }
      }
      if (data.recorded_at) payload.recorded_at = data.recorded_at;
      return api<{ ingested: number }>("/health/manual/today", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (res) => {
      track("health_manual_sync", { count: res.ingested });
      toast.success(`Saved ${res.ingested} metric(s)`);
      form.reset();
      qc.invalidateQueries({ queryKey: ["health-summary"] });
      qc.invalidateQueries({ queryKey: ["health-ts"] });
      invalidateAfterReadiness(qc);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-xl border border-border-strong bg-surface/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-medium text-foreground">Manual sync</h2>
          <p className="mt-1 text-sm text-muted">
            Log today&apos;s numbers here — no iPhone app required. Fill any fields you track and save.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="shrink-0 text-xs text-subtle hover:text-muted"
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
      </div>

      {expanded && (
        <form
          className="mt-4 space-y-4"
          onSubmit={form.handleSubmit((d) => sync.mutate(d))}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <label key={f.key} className="block">
                <span className="text-xs text-subtle">{f.label}</span>
                <input
                  type="number"
                  step={f.step ?? "1"}
                  placeholder={f.placeholder}
                  className="mt-1 w-full rounded-lg bg-background px-3 py-2 text-sm text-foreground ring-1 ring-border"
                  {...form.register(f.key, { valueAsNumber: true })}
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={sync.isPending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
            >
              {sync.isPending ? "Saving…" : "Save today"}
            </button>
            <button
              type="button"
              className="rounded-lg border border-border-strong px-4 py-2 text-sm text-muted"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                form.setValue("recorded_at", `${today}T12:00:00.000Z`);
              }}
            >
              Use noon today
            </button>
          </div>
          <p className="text-xs text-faint">
            Tip: you can also upload an Apple Health export.zip below for bulk history.
          </p>
        </form>
      )}
    </div>
  );
}
