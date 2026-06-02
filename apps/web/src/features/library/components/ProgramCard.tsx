"use client";

import Link from "next/link";
import { Calendar, Clock, Target } from "lucide-react";
import { motion } from "@/components/motion";

type ProgramCardProps = {
  program: {
    id: string;
    name: string;
    days_per_week: number;
    headline?: string;
    subtitle?: string;
    ideal_for?: string[];
    total_weeks?: number;
    session_minutes?: number;
    goal_tags?: string[];
    phases?: Array<{ name: string; weeks: number[] }>;
  };
};

export function ProgramCard({ program }: ProgramCardProps) {
  const phases = program.phases ?? [];
  const totalWeeks = program.total_weeks ?? phases.reduce((acc, p) => acc + p.weeks.length, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={`/library/programs/${encodeURIComponent(program.id)}`}
        className="group block overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface/80 to-background transition hover:border-cyan-800"
      >
        <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-cyan-400">
              {program.goal_tags?.[0] ?? "Program"}
            </p>
            <h3 className="mt-0.5 font-semibold text-foreground">{program.name}</h3>
            {program.subtitle && (
              <p className="mt-1 text-xs text-muted line-clamp-2">{program.subtitle}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/70 px-2 py-0.5">
            <Calendar className="h-3 w-3" />
            {program.days_per_week}d/wk
          </span>
          {totalWeeks > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/70 px-2 py-0.5">
              <Target className="h-3 w-3" />
              {totalWeeks}-week block
            </span>
          )}
          {program.session_minutes && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/70 px-2 py-0.5">
              <Clock className="h-3 w-3" />
              {program.session_minutes} min
            </span>
          )}
        </div>

        {phases.length > 0 && (
          <div className="mt-3">
            <div className="flex gap-0.5">
              {phases.map((p, i) => {
                const isDeload = /deload/i.test(p.name);
                return (
                  <div
                    key={i}
                    className={`h-2 rounded-full ${
                      isDeload ? "bg-emerald-600" : i === 0 ? "bg-cyan-500" : "bg-red-500"
                    }`}
                    style={{ flexGrow: p.weeks.length }}
                    title={`${p.name} (${p.weeks.length} wk)`}
                  />
                );
              })}
            </div>
            <p className="mt-1 text-[10px] text-faint">
              {phases.length} phase{phases.length === 1 ? "" : "s"} ·{" "}
              {phases.map((p) => p.name.split(" ")[0]).join(" → ")}
            </p>
          </div>
        )}
      </div>

        {program.ideal_for && (
          <div className="border-t border-border bg-background/60 px-4 py-2 text-[10px] uppercase tracking-wide text-subtle">
            For {program.ideal_for.join(" · ")}
          </div>
        )}
      </Link>
    </motion.div>
  );
}
