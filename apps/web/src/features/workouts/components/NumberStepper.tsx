"use client";

import { Minus, Plus } from "lucide-react";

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
    <div className="rounded-lg bg-zinc-900 p-2 ring-1 ring-zinc-800">
      <p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p>
      <div className="mt-1 flex items-center gap-1">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step))}
          className="rounded-md bg-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-700"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          inputMode="decimal"
          value={Number.isNaN(value) ? "" : value}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (!Number.isNaN(v)) onChange(clamp(v));
          }}
          aria-label={label}
          className="w-full bg-transparent text-center font-mono text-lg text-white outline-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step))}
          className="rounded-md bg-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      {unit && <p className="text-right text-[10px] text-zinc-600">{unit}</p>}
    </div>
  );
}
