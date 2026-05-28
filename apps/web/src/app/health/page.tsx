"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { apiForm } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { AuthPrompt } from "@/components/AuthPrompt";
import { HealthDashboard } from "@/features/health/HealthDashboard";
import { AppleShortcutCard } from "@/features/health/AppleShortcutCard";
import { GarminCard } from "@/features/health/GarminCard";

export default function HealthPage() {
  return (
    <Suspense fallback={<div className="p-6 h-40 animate-pulse rounded-xl bg-zinc-900" />}>
      <HealthPageInner />
    </Suspense>
  );
}

function HealthPageInner() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const search = useSearchParams();
  const authed = useIsAuthed();

  useEffect(() => {
    if (search.get("garmin") === "connected") {
      toast.success("Garmin connected — tap Sync to pull recent data");
    }
  }, [search]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const result = await apiForm<{ job_id: string }>("/health/apple/import", fd);
      setJobId(result.job_id);
      toast.success("Import started — large exports may take a few minutes");
    } catch {
      toast.error("Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-8 p-6 pb-24 max-w-3xl">
      <h1 className="text-2xl font-bold">Health</h1>

      {!authed && <AuthPrompt title="Sign in to sync health data" />}

      <HealthDashboard />

      {authed && (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-zinc-300">Apple Health</h2>
            <AppleShortcutCard />

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <h3 className="font-medium text-white">Bulk import from export.zip</h3>
              <p className="mt-1 text-sm text-zinc-400">
                For full history: open Health app → tap your avatar → <em>Export All Health Data</em> → upload the resulting ZIP here.
                Steps, resting HR, HRV, sleep, weight and VO₂ records will be ingested.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-red-700">
                  <input type="file" accept=".zip,.xml" onChange={handleUpload} disabled={importing} className="hidden" />
                  {importing ? "Uploading…" : "Choose export.zip"}
                </label>
                {jobId && <span className="text-xs text-zinc-500">Job {jobId.slice(0, 8)} — processing in background</span>}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium text-zinc-300">Garmin</h2>
            <GarminCard />
          </section>
        </>
      )}
    </div>
  );
}
