"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Link2, RefreshCw, Trash2, Upload } from "lucide-react";
import { api, apiForm } from "@/core/api-client";

type Status = {
  configured: boolean;
  connected: boolean;
  last_synced_at: string | null;
  garmin_user_id: string | null;
};

export function GarminCard() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: status, isLoading } = useQuery({
    queryKey: ["garmin-status"],
    queryFn: () => api<Status>("/health/garmin/status"),
  });

  const connect = useMutation({
    mutationFn: () => api<{ authorize_url: string }>("/health/garmin/connect", { method: "POST" }),
    onSuccess: (d) => {
      window.location.href = d.authorize_url;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sync = useMutation({
    mutationFn: () => api<{ ingested: number }>("/health/garmin/sync?days=7", { method: "POST" }),
    onSuccess: (d) => {
      toast.success(`Synced ${d.ingested} sample(s) from Garmin`);
      qc.invalidateQueries({ queryKey: ["health-summary"] });
      qc.invalidateQueries({ queryKey: ["health-ts"] });
      qc.invalidateQueries({ queryKey: ["garmin-status"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnect = useMutation({
    mutationFn: () => api("/health/garmin/disconnect", { method: "POST" }),
    onSuccess: () => {
      toast.success("Garmin disconnected");
      qc.invalidateQueries({ queryKey: ["garmin-status"] });
    },
  });

  const upload = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiForm<{ sport: string; samples: number }>("/health/garmin/activity", fd);
    },
    onSuccess: (d) => {
      toast.success(`${d.sport} activity imported (${d.samples} samples)`);
      qc.invalidateQueries({ queryKey: ["health-summary"] });
      qc.invalidateQueries({ queryKey: ["health-ts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-xl bg-zinc-900" />;
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-medium text-white">Garmin</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Pull steps, sleep, HRV, VO₂ and workouts straight from your Garmin device.
          </p>
        </div>
        {status?.connected ? (
          <span className="rounded-full bg-emerald-900/40 px-2 py-0.5 text-xs text-emerald-200">Connected</span>
        ) : (
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">Not connected</span>
        )}
      </div>

      {!status?.configured && (
        <div className="mt-3 rounded-lg border border-amber-900/40 bg-amber-950/20 p-3 text-xs text-amber-200">
          Garmin Health API requires a partner key. Once you have one, set{" "}
          <code className="rounded bg-zinc-900 px-1">GARMIN_CONSUMER_KEY</code> and{" "}
          <code className="rounded bg-zinc-900 px-1">GARMIN_CONSUMER_SECRET</code> in <code>.envrc.local</code>.{" "}
          <a
            href="https://developer.garmin.com/health-api/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-amber-100 underline"
          >
            Apply
            <ExternalLink className="h-3 w-3" />
          </a>
          . The TCX upload below works without any API key.
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {status?.connected ? (
          <>
            <button
              type="button"
              onClick={() => sync.mutate()}
              disabled={sync.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} />
              {sync.isPending ? "Syncing…" : "Sync last 7 days"}
            </button>
            <button
              type="button"
              onClick={() => disconnect.mutate()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:border-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Disconnect
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => connect.mutate()}
            disabled={!status?.configured || connect.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60 sm:col-span-2"
          >
            <Link2 className="h-4 w-4" />
            Connect Garmin
          </button>
        )}
      </div>

      <div className="mt-4 border-t border-zinc-800 pt-3">
        <p className="text-xs uppercase tracking-wide text-zinc-500">Manual activity import</p>
        <p className="mt-1 text-xs text-zinc-400">
          Export an activity from Garmin Connect — either <strong>.fit</strong> or <strong>.tcx</strong> works — and drop it
          here.{" "}
          <a
            href="https://support.garmin.com/en-US/?faq=W1TvTPW8JF6LfJSfK512Q8"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-red-400 hover:underline"
          >
            How to export <ExternalLink className="h-3 w-3" />
          </a>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={upload.isPending}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-red-700 disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {upload.isPending ? "Uploading…" : "Upload .fit or .tcx"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".tcx,.fit,.xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {status?.last_synced_at && (
        <p className="mt-3 text-[11px] text-zinc-600">
          Last sync: {new Date(status.last_synced_at).toLocaleString()}
        </p>
      )}
    </div>
  );
}
