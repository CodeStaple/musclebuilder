"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Filter, Search } from "lucide-react";
import { api } from "@/core/api-client";
import { TrickCard } from "@/features/library/components/TrickCard";
import { ProgramCard } from "@/features/library/components/ProgramCard";

type Tab = "tricks" | "programs" | "science";

type Trick = {
  id: string;
  name: string;
  description: string;
  category?: string;
  difficulty?: number;
  tempo?: string | null;
  rir_target?: number | null;
};

type Program = {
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

type RecoveryFact = {
  id: string;
  title: string;
  body: string;
  citation_url?: string;
  tau_hours?: number;
};

const TRICK_CATEGORIES: Array<{ id: string | null; label: string }> = [
  { id: null, label: "All" },
  { id: "intensity", label: "Intensity" },
  { id: "volume", label: "Volume" },
  { id: "form", label: "Form" },
  { id: "nutrition", label: "Nutrition" },
];

const PROGRAM_LEVELS: Array<{ id: string | null; label: string }> = [
  { id: null, label: "All levels" },
  { id: "Beginner", label: "Beginner" },
  { id: "Intermediate", label: "Intermediate" },
  { id: "Advanced", label: "Advanced" },
];

export default function LibraryPage() {
  const [tab, setTab] = useState<Tab>("tricks");
  const [query, setQuery] = useState("");
  const [trickCat, setTrickCat] = useState<string | null>(null);
  const [programLevel, setProgramLevel] = useState<string | null>(null);

  const { data: tricks } = useQuery({
    queryKey: ["tricks"],
    queryFn: () => api<Trick[]>("/library/tricks"),
  });
  const { data: programs } = useQuery({
    queryKey: ["programs"],
    queryFn: () => api<Program[]>("/programs"),
  });
  const { data: science } = useQuery({
    queryKey: ["library", "recovery"],
    queryFn: () => api<RecoveryFact[]>("/library/recovery"),
  });

  const filteredTricks = useMemo(() => {
    let list = tricks ?? [];
    if (trickCat) list = list.filter((t) => t.category === trickCat);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
      );
    }
    return list;
  }, [tricks, trickCat, query]);

  const filteredPrograms = useMemo(() => {
    let list = programs ?? [];
    if (programLevel) list = list.filter((p) => (p.ideal_for ?? []).includes(programLevel));
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.subtitle ?? "").toLowerCase().includes(q));
    }
    return list;
  }, [programs, programLevel, query]);

  return (
    <div className="space-y-6 p-6 pb-24 max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Library</h1>
          <p className="text-sm text-zinc-400">
            Coaching tools, periodized programs, and recovery science — pick a tab.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="w-56 rounded-lg bg-zinc-900 py-2 pl-9 pr-3 text-sm text-white ring-1 ring-zinc-800"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-zinc-800">
        {(
          [
            { id: "tricks", label: "Training Tricks", count: tricks?.length },
            { id: "programs", label: "Programs", count: programs?.length },
            { id: "science", label: "Recovery Science", count: science?.length },
          ] as Array<{ id: Tab; label: string; count?: number }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`relative -mb-px border-b-2 px-3 py-2 text-sm transition ${
              tab === t.id
                ? "border-red-500 text-white"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {t.label}
            {t.count != null && (
              <span className="ml-2 rounded-full bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "tricks" && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Filter className="h-3.5 w-3.5 text-zinc-500" />
            {TRICK_CATEGORIES.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setTrickCat(c.id)}
                className={`rounded-full px-3 py-1 transition ${
                  trickCat === c.id
                    ? "bg-red-600 text-white"
                    : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTricks.map((t) => (
              <TrickCard key={t.id} trick={t} />
            ))}
            {filteredTricks.length === 0 && (
              <p className="col-span-full text-sm text-zinc-500">No tricks match.</p>
            )}
          </div>
        </>
      )}

      {tab === "programs" && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Filter className="h-3.5 w-3.5 text-zinc-500" />
            {PROGRAM_LEVELS.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={() => setProgramLevel(l.id)}
                className={`rounded-full px-3 py-1 transition ${
                  programLevel === l.id
                    ? "bg-cyan-600 text-white"
                    : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPrograms.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
            {filteredPrograms.length === 0 && (
              <p className="col-span-full text-sm text-zinc-500">No programs match.</p>
            )}
          </div>
        </>
      )}

      {tab === "science" && (
        <div className="grid gap-4 md:grid-cols-2">
          {(science ?? []).map((f) => (
            <div key={f.id} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium text-white">{f.title}</h3>
                {f.tau_hours != null && (
                  <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] uppercase tracking-wide text-zinc-400">
                    τ {f.tau_hours}h
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.body}</p>
              {f.citation_url && (
                <a
                  href={f.citation_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs text-red-400 hover:underline"
                >
                  Source <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
