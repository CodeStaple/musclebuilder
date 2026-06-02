"use client";

type PlateCalculatorProps = {
  targetKg: number;
  barKg?: number;
  plates?: number[];
};

const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

export function PlateCalculator({ targetKg, barKg = 20, plates = DEFAULT_PLATES }: PlateCalculatorProps) {
  const perSide = Math.max(0, (targetKg - barKg) / 2);
  const sorted = [...plates].sort((a, b) => b - a);
  let remaining = perSide;
  const eachSide: number[] = [];
  for (const p of sorted) {
    while (remaining >= p - 0.01) {
      eachSide.push(p);
      remaining -= p;
    }
  }
  const actual = barKg + eachSide.reduce((a, b) => a + b, 0) * 2;

  return (
    <div className="rounded-lg border border-border bg-surface/60 p-3 text-sm">
      <p className="text-xs text-subtle">Plates per side ({barKg}kg bar)</p>
      <p className="mt-1 font-mono text-foreground">
        {eachSide.length ? eachSide.join(" + ") : "—"} → {actual.toFixed(1)} kg total
      </p>
    </div>
  );
}
