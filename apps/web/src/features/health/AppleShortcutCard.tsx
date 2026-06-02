"use client";

import { useState } from "react";
import { Check, Copy, FileDown } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/core/api-client";

type ShortcutConfig = {
  endpoint: string;
  token: string;
  method: string;
  headers: Record<string, string>;
  body_template: Record<string, string>;
  instructions: string[];
};

export function AppleShortcutCard() {
  const [config, setConfig] = useState<ShortcutConfig | null>(null);

  const generate = useMutation({
    mutationFn: () => api<ShortcutConfig>("/health/apple/shortcut"),
    onSuccess: (c) => {
      setConfig(c);
      toast.success("Shortcut token created");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-medium text-foreground">Apple Health → Daily via Shortcut</h2>
          <p className="mt-1 text-sm text-muted">
            Easiest no-app option. Create an iOS Shortcut that pulls today&apos;s HealthKit numbers and POSTs them here automatically each morning.
          </p>
        </div>
        {!config && (
          <button
            type="button"
            onClick={() => generate.mutate()}
            disabled={generate.isPending}
            className="shrink-0 rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            {generate.isPending ? "Generating…" : "Set up"}
          </button>
        )}
      </div>

      {config && (
        <div className="mt-4 space-y-3">
          <div className="grid gap-2">
            <div className="rounded-lg bg-background p-3 ring-1 ring-border">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-subtle">Endpoint</span>
                <button
                  type="button"
                  onClick={() => copy(config.endpoint)}
                  className="text-xs text-muted hover:text-foreground"
                  aria-label="Copy endpoint"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-foreground">{config.endpoint}</p>
            </div>
            <div className="rounded-lg bg-background p-3 ring-1 ring-border">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-subtle">Auth header (long-lived)</span>
                <button
                  type="button"
                  onClick={() => copy(`Bearer ${config.token}`)}
                  className="text-xs text-muted hover:text-foreground"
                  aria-label="Copy token"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-foreground">Bearer {config.token}</p>
            </div>
            <div className="rounded-lg bg-background p-3 ring-1 ring-border">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-subtle">JSON body template</span>
                <button
                  type="button"
                  onClick={() => copy(JSON.stringify(config.body_template, null, 2))}
                  className="text-xs text-muted hover:text-foreground"
                  aria-label="Copy body"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
              <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-muted">
                {JSON.stringify(config.body_template, null, 2)}
              </pre>
            </div>
          </div>

          <ol className="space-y-1.5 text-xs text-muted">
            {config.instructions.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] text-muted">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="rounded-lg border border-emerald-900/40 bg-emerald-950/20 p-2 text-xs text-emerald-200">
            <Check className="mr-1 inline h-3 w-3" />
            Token is long-lived. Keep it private; rotate by generating a new one.
          </p>
        </div>
      )}

      <div className="mt-4 flex items-center gap-3 border-t border-border pt-3 text-xs text-subtle">
        <FileDown className="h-3.5 w-3.5" />
        <span>Or upload an export.zip below for full historical backfill.</span>
      </div>
    </div>
  );
}
