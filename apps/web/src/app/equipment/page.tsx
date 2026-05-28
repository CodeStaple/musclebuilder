"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronRight, Search } from "lucide-react";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";

type Preset = { id: string; name: string; description: string; equipment_ids: string[] };
type Equipment = { id: string; name: string; line?: string; image_url?: string };

const labelize = (id: string) =>
  id.replace(/^tg_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function EquipmentPage() {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");

  const { data: presets } = useQuery({
    queryKey: ["equipment-presets"],
    queryFn: () => api<Preset[]>("/equipment/presets"),
  });

  const { data: equipment } = useQuery({
    queryKey: ["equipment-catalog"],
    queryFn: () => api<Equipment[]>("/equipment"),
  });

  const save = useMutation({
    mutationFn: (presetId: string) =>
      api("/me/gym-profile/preset", { method: "PUT", body: JSON.stringify({ preset_id: presetId }) }),
    onSuccess: (_, id) => {
      track("preset_set", { area: "equipment", id });
      toast.success("Gym saved");
      qc.invalidateQueries({ queryKey: ["gym-profile"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filteredEquipment = (equipment ?? []).filter((e) =>
    query.trim()
      ? e.name.toLowerCase().includes(query.toLowerCase()) || (e.line ?? "").toLowerCase().includes(query.toLowerCase())
      : true,
  );

  return (
    <div className="space-y-8 p-6 pb-24 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Your gym</h1>
        <p className="text-sm text-zinc-400">Pick a preset or browse equipment to see exercises you can do.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-300">Quick presets</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(presets ?? []).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => save.mutate(p.id)}
              disabled={save.isPending}
              className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 text-left hover:border-red-700"
            >
              <p className="font-medium text-white">{p.name}</p>
              <p className="mt-1 text-xs text-zinc-500">{p.equipment_ids.length} pieces</p>
              <p className="mt-2 text-xs text-zinc-400">{p.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-zinc-300">Browse equipment</h2>
          <div className="relative">
            <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search machines"
              className="w-48 rounded-lg bg-zinc-900 py-1.5 pl-7 pr-2 text-xs text-white ring-1 ring-zinc-800"
            />
          </div>
        </div>

        {filteredEquipment.length === 0 ? (
          <p className="text-sm text-zinc-500">No matches.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEquipment.map((eq) => (
              <Link
                key={eq.id}
                href={`/equipment/${encodeURIComponent(eq.id)}`}
                className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 transition hover:border-red-800"
              >
                {eq.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={eq.image_url}
                    alt={eq.name}
                    className="h-12 w-16 shrink-0 rounded bg-zinc-800 object-cover"
                  />
                ) : (
                  <div className="h-12 w-16 shrink-0 rounded bg-zinc-800" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{eq.name || labelize(eq.id)}</p>
                  {eq.line && <p className="truncate text-xs text-zinc-500">{eq.line}</p>}
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
