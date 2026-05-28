"use client";

import { useState } from "react";
import { apiForm } from "@/core/api-client";

export default function HealthPage() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const result = await apiForm<{ job_id: string }>("/health/apple/import", fd);
    setJobId(result.job_id);
    setStatus("Processing…");
  };

  return (
    <div className="p-6 max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Apple Health Import</h1>
      <div className="rounded-lg border border-amber-800 bg-amber-950/30 p-4 text-sm text-amber-200">
        Web apps cannot read HealthKit live. Export your data from the Health app (Profile → Export All Health Data) and upload the ZIP here.
      </div>
      <div className="rounded-xl border-2 border-dashed border-zinc-700 p-8 text-center">
        <input type="file" accept=".zip,.xml" onChange={handleUpload} className="text-sm text-zinc-400" />
        <p className="mt-2 text-xs text-zinc-500">Supports export.zip up to 500 MB</p>
      </div>
      {jobId && <p className="text-sm text-zinc-400">Job {jobId}: {status}</p>}
      <div className="rounded-lg border border-zinc-800 p-4 text-sm text-zinc-400">
        <h3 className="font-medium text-white mb-2">iOS Shortcut (optional)</h3>
        <p>Create a Shortcut that exports Health data and POSTs to your MuscleBuilder instance on a schedule.</p>
      </div>
    </div>
  );
}
