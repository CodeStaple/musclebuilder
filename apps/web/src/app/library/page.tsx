"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";

export default function LibraryPage() {
  const { data: recovery } = useQuery({ queryKey: ["recovery"], queryFn: () => api<Array<{ id: string; title: string; body: string; citation_url?: string }>>("/library/recovery") });
  const { data: tricks } = useQuery({ queryKey: ["tricks"], queryFn: () => api<Array<{ id: string; name: string; description: string }>>("/library/tricks") });
  const { data: programs } = useQuery({ queryKey: ["programs"], queryFn: () => api<Array<{ id: string; name: string; days_per_week: number }>>("/programs") });

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-2xl font-bold">Library</h1>
      <section>
        <h2 className="mb-4 text-lg font-medium text-red-400">Recovery Science</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(recovery || []).slice(0, 6).map((f) => (
            <div key={f.id} className="rounded-xl border border-zinc-800 p-4">
              <h3 className="font-medium text-white">{f.title}</h3>
              <p className="mt-2 text-sm text-zinc-400">{f.body}</p>
              {f.citation_url && <a href={f.citation_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-red-400">Source →</a>}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-lg font-medium text-orange-400">Training Tricks</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(tricks || []).map((t) => (
            <div key={t.id} className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
              <h3 className="font-medium text-white">{t.name}</h3>
              <p className="mt-1 text-xs text-zinc-400">{t.description}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-lg font-medium text-cyan-400">Programs</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(programs || []).map((p) => (
            <div key={p.id} className="rounded-lg border border-zinc-800 p-4">
              <h3 className="font-medium">{p.name}</h3>
              <p className="text-sm text-zinc-400">{p.days_per_week} days/week</p>
              <button className="mt-2 rounded bg-red-600 px-3 py-1 text-xs text-white">Apply Program</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
