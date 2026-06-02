"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { motion } from "@/components/motion";

type TrickCardProps = {
  trick: {
    id: string;
    name: string;
    description: string;
    category?: string;
    difficulty?: number;
    tempo?: string | null;
    rir_target?: number | null;
  };
};

const CATEGORY_TINTS: Record<string, { from: string; ring: string; label: string }> = {
  intensity: { from: "from-red-950/40", ring: "ring-red-900/40", label: "Intensity" },
  volume: { from: "from-orange-950/40", ring: "ring-orange-900/40", label: "Volume" },
  form: { from: "from-cyan-950/40", ring: "ring-cyan-900/40", label: "Form" },
  nutrition: { from: "from-emerald-950/40", ring: "ring-emerald-900/40", label: "Nutrition" },
  programming: { from: "from-violet-950/40", ring: "ring-violet-900/40", label: "Programming" },
};

export function TrickCard({ trick }: TrickCardProps) {
  const cat = trick.category ? CATEGORY_TINTS[trick.category] : undefined;
  const diff = trick.difficulty ?? 0;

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
        href={`/library/tricks/${encodeURIComponent(trick.id)}`}
        className={`group block rounded-2xl border border-border bg-gradient-to-br ${cat?.from ?? "from-surface/60"} to-background p-4 ring-1 ring-border/40 transition hover:border-red-800 hover:${cat?.ring ?? "ring-red-900/40"}`}
      >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-subtle">
            {cat?.label ?? "Technique"}
          </p>
          <h3 className="mt-0.5 font-medium text-foreground">{trick.name}</h3>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-red-400" />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted line-clamp-3">{trick.description}</p>
      <div className="mt-3 flex items-center justify-between text-[11px] text-subtle">
        <div className="flex items-center gap-2">
          {trick.tempo && (
            <span className="rounded-full bg-surface-2/80 px-2 py-0.5 font-mono">
              {trick.tempo}
            </span>
          )}
          {trick.rir_target != null && (
            <span className="rounded-full bg-surface-2/80 px-2 py-0.5">
              RIR {trick.rir_target}
            </span>
          )}
        </div>
          {diff > 0 && (
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${i < diff ? "bg-red-500" : "bg-surface-2"}`}
                />
              ))}
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
