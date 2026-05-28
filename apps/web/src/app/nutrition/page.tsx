"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiForm } from "@/core/api-client";

export default function NutritionPage() {
  const [query, setQuery] = useState("");
  const [cameraResult, setCameraResult] = useState<Record<string, unknown> | null>(null);

  const { data: foods } = useQuery({
    queryKey: ["foods", query],
    queryFn: () => api<Array<{ id: string; name: string; kcal_per_100g: number; protein_g: number; carbs_g: number; fat_g: number }>>(`/foods/search?q=${encodeURIComponent(query)}`),
    enabled: query.length > 1,
  });

  const handleCamera = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const result = await apiForm<Record<string, unknown>>("/nutrition/photo", fd);
    setCameraResult(result);
  };

  const total = { p: 120, c: 200, f: 65, kcal: 1985 };
  const target = { p: 180, c: 250, f: 70, kcal: 2400 };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Nutrition</h1>
      <div className="grid gap-4 md:grid-cols-4">
        {(["Protein", "Carbs", "Fat", "Calories"] as const).map((label, i) => {
          const keys = ["p", "c", "f", "kcal"] as const;
          const k = keys[i];
          const pct = Math.min(100, (total[k] / target[k]) * 100);
          return (
            <div key={label} className="rounded-xl border border-zinc-800 p-4 text-center">
              <div className="relative mx-auto h-20 w-20">
                <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#27272a" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#dc2626" strokeWidth="3" strokeDasharray={`${pct} 100`} />
                </svg>
              </div>
              <p className="mt-2 text-sm text-zinc-400">{label}</p>
              <p className="font-mono text-white">{total[k]}/{target[k]}{k === "kcal" ? "" : "g"}</p>
            </div>
          );
        })}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Food Search</h2>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search USDA…" className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
          <ul className="mt-2 max-h-48 overflow-y-auto space-y-1">
            {(foods || []).map((f) => (
              <li key={f.id} className="rounded bg-zinc-800 px-3 py-2 text-sm">{f.name} — {f.kcal_per_100g} kcal/100g</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Camera Log</h2>
          <input type="file" accept="image/*" capture="environment" onChange={handleCamera} className="text-sm text-zinc-400" />
          {cameraResult && (
            <div className="mt-2 rounded bg-zinc-800 p-3 text-sm">
              <p>{String(cameraResult.name)} (~{String(cameraResult.grams_estimate)}g)</p>
              <p className="text-zinc-400">Confidence: {String(cameraResult.confidence)}</p>
              <button className="mt-2 rounded bg-red-600 px-3 py-1 text-xs text-white">Confirm & Log</button>
            </div>
          )}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Hydration</h2>
          <p className="text-2xl font-mono text-cyan-400">1.8L / 2.5L</p>
          <button className="mt-2 rounded bg-cyan-800 px-3 py-1 text-xs text-white">+250ml</button>
        </div>
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Supplements</h2>
          <p className="text-sm text-zinc-400">Creatine 5g, Vitamin D 2000IU</p>
        </div>
      </div>
    </div>
  );
}
