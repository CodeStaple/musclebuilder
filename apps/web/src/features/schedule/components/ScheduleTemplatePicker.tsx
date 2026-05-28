"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, startOfWeek } from "date-fns";
import { toast } from "sonner";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";

type Template = {
  id: string;
  name: string;
  days_per_week: number;
  description: string;
};

export function ScheduleTemplatePicker() {
  const qc = useQueryClient();
  const weekStartStr = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const { data: templates } = useQuery({
    queryKey: ["schedule-templates"],
    queryFn: () => api<Template[]>("/schedule/templates"),
  });

  const apply = useMutation({
    mutationFn: (templateId: string) =>
      api("/schedule/apply", {
        method: "POST",
        body: JSON.stringify({ template_id: templateId, week_start: weekStartStr, overwrite: true }),
      }),
    onSuccess: (_, id) => {
      track("template_applied", { area: "schedule", id });
      toast.success("Week plan applied");
      qc.invalidateQueries({ queryKey: ["schedule"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(templates ?? []).map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => apply.mutate(t.id)}
          disabled={apply.isPending}
          className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 text-left hover:border-red-800"
        >
          <p className="font-medium text-white">{t.name}</p>
          <p className="mt-1 text-xs text-zinc-500">{t.days_per_week} days/week</p>
          <p className="mt-2 text-xs text-zinc-400 line-clamp-2">{t.description}</p>
        </button>
      ))}
    </div>
  );
}
