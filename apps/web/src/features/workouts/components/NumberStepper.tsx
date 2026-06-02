"use client";

import { Minus, Plus } from "lucide-react";
import { motion } from "@/components/motion";

type Props = {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
};

export function NumberStepper({ label, value, onChange, step = 1, min = 0, max = 1000, unit }: Props) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 1000) / 1000));
  return (
    <div className="rounded-lg bg-surface p-2 ring-1 ring-border">
      <p className="text-[10px] uppercase tracking-wide text-subtle">{label}</p>
      <div className="mt-1 flex items-center gap-1">
        <motion.button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step))}
          whileTap={{ scale: 0.85 }}
          className="rounded-md bg-surface-2 p-1.5 text-muted hover:bg-surface-2"
        >
          <Minus className="h-3.5 w-3.5" />
        </motion.button>
        <input
          inputMode="decimal"
          value={Number.isNaN(value) ? "" : value}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (!Number.isNaN(v)) onChange(clamp(v));
          }}
          aria-label={label}
          className="w-full bg-transparent text-center font-mono text-lg text-foreground outline-none"
        />
        <motion.button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step))}
          whileTap={{ scale: 0.85 }}
          className="rounded-md bg-surface-2 p-1.5 text-muted hover:bg-surface-2"
        >
          <Plus className="h-3.5 w-3.5" />
        </motion.button>
      </div>
      {unit && <p className="text-right text-[10px] text-faint">{unit}</p>}
    </div>
  );
}
