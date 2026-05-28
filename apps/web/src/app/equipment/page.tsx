"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";

export default function EquipmentPage() {
  const [line, setLine] = useState("");
  const { data: equipment } = useQuery({
    queryKey: ["equipment", line],
    queryFn: () => api<Array<{ id: string; name: string; line: string; primary_muscles: Record<string, number> }>>(`/equipment${line ? `?line=${line}` : ""}`),
  });

  const lines = [...new Set((equipment || []).map((e) => e.line))];

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Technogym Equipment</h1>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setLine("")} className={`rounded-lg px-3 py-1 text-xs ${!line ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400"}`}>All</button>
        {lines.map((l) => (
          <button key={l} onClick={() => setLine(l)} className={`rounded-lg px-3 py-1 text-xs ${line === l ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400"}`}>{l}</button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(equipment || []).map((e) => (
          <div key={e.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="mb-2 h-24 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-600 text-xs">{e.line}</div>
            <h3 className="font-medium text-white">{e.name}</h3>
            <p className="mt-1 text-xs text-zinc-500">{Object.keys(e.primary_muscles || {}).slice(0, 3).join(", ")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
