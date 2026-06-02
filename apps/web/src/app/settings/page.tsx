"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { api } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { useWebPush } from "@/core/useWebPush";

type NewsletterPrefs = {
  enabled: boolean;
  send_hour: number;
  timezone: string;
  email_configured: boolean;
};

function DailyEmailCard() {
  const qc = useQueryClient();
  const browserTz =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const authed = useIsAuthed();
  const { data } = useQuery({
    queryKey: ["newsletter-prefs"],
    queryFn: () => api<NewsletterPrefs>("/me/newsletter"),
    retry: false,
    enabled: authed,
  });

  const [hour, setHour] = useState(7);
  useEffect(() => {
    if (data) setHour(data.send_hour);
  }, [data]);

  const enabled = data?.enabled ?? false;

  const save = useMutation({
    mutationFn: (next: { enabled: boolean; send_hour: number }) =>
      api<NewsletterPrefs>("/me/newsletter", {
        method: "PUT",
        body: JSON.stringify({
          enabled: next.enabled,
          send_hour: next.send_hour,
          timezone: data?.timezone && data.timezone !== "UTC" ? data.timezone : browserTz,
        }),
      }),
    onSuccess: (res) => {
      qc.setQueryData(["newsletter-prefs"], res);
      toast.success(res.enabled ? "Daily email on" : "Daily email off");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sendTest = useMutation({
    mutationFn: () => api<{ sent: boolean; email_configured: boolean }>("/me/newsletter/test", { method: "POST" }),
    onSuccess: (res) =>
      res.sent
        ? toast.success("Preview sent — check your inbox")
        : toast.error(res.email_configured ? "Could not send preview" : "Email not configured on the server"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-3 font-medium text-red-400">Daily email</h2>
      <div className="space-y-3 text-sm text-muted">
        <div className="flex items-center justify-between">
          <div>
            <p>Daily coaching email</p>
            <p className="text-xs text-subtle">Readiness, today&apos;s plan, streak, PRs, and a coach note.</p>
          </div>
          <button
            type="button"
            onClick={() => save.mutate({ enabled: !enabled, send_hour: hour })}
            disabled={save.isPending}
            className={`rounded-lg px-3 py-1.5 text-xs disabled:opacity-60 ${
              enabled
                ? "border border-border-strong hover:border-border-strong"
                : "bg-red-600 text-white hover:bg-red-500"
            }`}
          >
            {enabled ? "Disable" : save.isPending ? "Enabling…" : "Enable"}
          </button>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-3">
          <span>Send time</span>
          <select
            value={hour}
            onChange={(e) => {
              const h = Number(e.target.value);
              setHour(h);
              if (enabled) save.mutate({ enabled: true, send_hour: h });
            }}
            className="rounded bg-surface px-2 py-1 text-xs text-muted"
            aria-label="Send time"
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
        <p className="flex items-center justify-between text-xs text-subtle">
          <span>Timezone</span>
          <span>{data?.timezone && data.timezone !== "UTC" ? data.timezone : browserTz}</span>
        </p>
        {enabled && (
          <button
            type="button"
            onClick={() => sendTest.mutate()}
            disabled={sendTest.isPending}
            className="text-xs text-cyan-400 hover:underline disabled:opacity-60"
          >
            {sendTest.isPending ? "Sending…" : "Send me a preview"}
          </button>
        )}
        {data && !data.email_configured && (
          <p className="text-xs text-amber-500/80">Email delivery isn&apos;t configured on the server yet.</p>
        )}
      </div>
    </section>
  );
}

function PushNotificationsCard() {
  const { state, busy, subscribe, unsubscribe } = useWebPush();
  const enabled = state === "subscribed";

  const test = async () => {
    try {
      const res = await api<{ sent: number }>("/me/devices/test", {
        method: "POST",
        body: JSON.stringify({ title: "MuscleBuilder", body: "Notifications are working." }),
      });
      toast.success(res.sent > 0 ? "Test notification sent" : "No deliverable devices (configure VAPID)");
    } catch {
      toast.error("Could not send test");
    }
  };

  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-3 font-medium text-red-400">Notifications</h2>
      <div className="space-y-3 text-sm text-muted">
        <div className="flex items-center justify-between">
          <div>
            <p>Push notifications</p>
            <p className="text-xs text-subtle">Daily check-in reminder, streak-at-risk, rest timer.</p>
          </div>
          {state === "unsupported" ? (
            <span className="text-xs text-faint">Unsupported</span>
          ) : enabled ? (
            <button type="button" onClick={unsubscribe} disabled={busy} className="rounded-lg border border-border-strong px-3 py-1.5 text-xs hover:border-border-strong disabled:opacity-60">
              Disable
            </button>
          ) : (
            <button type="button" onClick={subscribe} disabled={busy} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white hover:bg-red-500 disabled:opacity-60">
              {busy ? "Enabling…" : "Enable"}
            </button>
          )}
        </div>
        {enabled && (
          <button type="button" onClick={test} className="text-xs text-cyan-400 hover:underline">
            Send a test notification
          </button>
        )}
        <p className="flex items-center justify-between border-t border-border pt-3 text-muted">
          <span>Rest timer sound &amp; vibration</span>
          <span className="text-xs text-emerald-400">On</span>
        </p>
      </div>
    </section>
  );
}

type ApiToken = {
  id: string;
  name: string;
  prefix: string;
  created_at?: string;
  last_used_at?: string | null;
  expires_at?: string | null;
};

function ApiTokensCard() {
  const qc = useQueryClient();
  const authed = useIsAuthed();
  const [name, setName] = useState("");
  const [created, setCreated] = useState<string | null>(null);

  const { data: tokens } = useQuery({
    queryKey: ["api-tokens"],
    queryFn: () => api<ApiToken[]>("/me/api-tokens"),
    retry: false,
    enabled: authed,
  });

  const create = useMutation({
    mutationFn: (tokenName: string) =>
      api<ApiToken & { token: string }>("/me/api-tokens", {
        method: "POST",
        body: JSON.stringify({ name: tokenName }),
      }),
    onSuccess: (res) => {
      setCreated(res.token);
      setName("");
      qc.invalidateQueries({ queryKey: ["api-tokens"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api(`/me/api-tokens/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Token revoked");
      qc.invalidateQueries({ queryKey: ["api-tokens"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!authed) return null;

  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-medium text-red-400">API tokens</h2>
      <p className="mb-3 text-xs text-subtle">
        Personal tokens for the external <code className="text-muted">/v1</code> API. Send them as
        <code className="text-muted"> Authorization: Bearer &lt;token&gt;</code>.
      </p>

      {created && (
        <div className="mb-3 rounded-lg border border-emerald-800 bg-emerald-950/40 p-3 text-xs">
          <p className="mb-1 text-emerald-300">Copy your token now — it won&apos;t be shown again:</p>
          <code className="block break-all rounded bg-black/40 p-2 text-emerald-200">{created}</code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(created);
              toast.success("Copied");
            }}
            className="mt-2 text-cyan-400 hover:underline"
          >
            Copy to clipboard
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate(name.trim());
        }}
        className="mb-3 flex gap-2"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Token name (e.g. My script)"
          className="flex-1 rounded-lg bg-surface px-3 py-2 text-sm text-foreground ring-1 ring-border"
        />
        <button
          type="submit"
          disabled={create.isPending || !name.trim()}
          className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white hover:bg-red-500 disabled:opacity-60"
        >
          {create.isPending ? "Creating…" : "Create"}
        </button>
      </form>

      <ul className="space-y-2">
        {tokens?.length ? (
          tokens.map((t) => (
            <li key={t.id} className="flex items-center justify-between text-sm text-muted">
              <span>
                {t.name}{" "}
                <code className="text-xs text-subtle">{t.prefix}…</code>
              </span>
              <button
                type="button"
                onClick={() => revoke.mutate(t.id)}
                disabled={revoke.isPending}
                className="text-xs text-red-400 hover:underline disabled:opacity-60"
              >
                Revoke
              </button>
            </li>
          ))
        ) : (
          <li className="text-xs text-faint">No tokens yet.</li>
        )}
      </ul>
    </section>
  );
}

type AiKeyStatus = {
  enabled: boolean;
  source: "byok" | "server" | "none";
  server_key_configured: boolean;
  key_hint: string | null;
};

function AiKeyCard() {
  const qc = useQueryClient();
  const authed = useIsAuthed();
  const [key, setKey] = useState("");

  const { data } = useQuery({
    queryKey: ["ai-key"],
    queryFn: () => api<AiKeyStatus>("/me/ai-key"),
    retry: false,
    enabled: authed,
  });

  const save = useMutation({
    mutationFn: (apiKey: string) =>
      api<AiKeyStatus>("/me/ai-key", { method: "PUT", body: JSON.stringify({ api_key: apiKey }) }),
    onSuccess: (res) => {
      qc.setQueryData(["ai-key"], res);
      setKey("");
      toast.success("Groq key saved — AI chat is enabled");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clear = useMutation({
    mutationFn: () => api<AiKeyStatus>("/me/ai-key", { method: "DELETE" }),
    onSuccess: (res) => {
      qc.setQueryData(["ai-key"], res);
      toast.success("Your Groq key was removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!authed) return null;

  const usingByok = data?.source === "byok";
  const usingServer = data?.source === "server";

  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-medium text-red-400">AI chat (Groq)</h2>
      <p className="mb-3 text-xs text-subtle">
        Powers the coach chat, voice, and food photo analysis. Use the shared server key, or bring your
        own from{" "}
        <a
          href="https://console.groq.com/keys"
          target="_blank"
          rel="noreferrer"
          className="text-cyan-400 hover:underline"
        >
          console.groq.com/keys
        </a>
        .
      </p>

      <div className="mb-3 flex items-center justify-between rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs">
        <span className="text-muted">Status</span>
        {data?.enabled ? (
          <span className="text-emerald-400">
            {usingByok ? `Enabled · your key (${data.key_hint})` : "Enabled · shared server key"}
          </span>
        ) : (
          <span className="text-amber-500/80">Not configured</span>
        )}
      </div>

      {usingByok ? (
        <div className="flex items-center justify-between text-sm text-muted">
          <span>
            Using your own Groq key <code className="text-xs text-subtle">{data?.key_hint}</code>
          </span>
          <button
            type="button"
            onClick={() => clear.mutate()}
            disabled={clear.isPending}
            className="text-xs text-red-400 hover:underline disabled:opacity-60"
          >
            {clear.isPending ? "Removing…" : data?.server_key_configured ? "Use server key" : "Remove"}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) save.mutate(key.trim());
          }}
          className="flex gap-2"
        >
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="gsk_…"
            autoComplete="off"
            className="flex-1 rounded-lg bg-surface px-3 py-2 font-mono text-sm text-foreground ring-1 ring-border"
          />
          <button
            type="submit"
            disabled={save.isPending || !key.trim()}
            className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white hover:bg-red-500 disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save key"}
          </button>
        </form>
      )}

      {usingServer && (
        <p className="mt-2 text-xs text-subtle">
          A shared server key is active. Add your own above to use your personal Groq quota instead.
        </p>
      )}
    </section>
  );
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const signedIn = useIsAuthed();

  return (
    <div className="p-6 max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      <AiKeyCard />
      <PushNotificationsCard />
      <DailyEmailCard />
      <ApiTokensCard />
      {[
        { title: "Account", items: ["Email", "Change password", "Sign out"] },
        { title: "Profile", items: ["Name", "Sex", "DOB", "Height", "Weight", "Body fat %"] },
        { title: "Preferences", items: ["Units (kg/lb)", "Locale", "Theme", "Color palette", "Reduced motion"] },
        { title: "Avatar", items: ["Default mode", "Default animation", "Auto-rotate"] },
        { title: "AI", items: ["Reasoning effort", "Show reasoning by default"] },
        { title: "Recovery Model", items: ["Per-muscle τ override (advanced)"] },
        { title: "Data", items: ["Export data (GDPR)", "Delete account"] },
      ].map((section) => (
        <section key={section.title} className="rounded-xl border border-border p-4">
          <h2 className="mb-3 font-medium text-red-400">{section.title}</h2>
          <ul className="space-y-2">
            {section.items.map((item) => (
              <li key={item} className="flex items-center justify-between text-sm text-muted">
                <span>{item}</span>
                {item === "Theme" ? (
                  <select value={theme} onChange={(e) => setTheme(e.target.value)} className="rounded bg-surface px-2 py-1 text-xs">
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="system">System</option>
                  </select>
                ) : item === "Sign out" ? (
                  signedIn ? (
                    <a href="/auth/logout" className="text-xs text-red-400 hover:underline">
                      Sign out
                    </a>
                  ) : (
                    <a href="/auth/login" className="text-xs text-red-400 hover:underline">
                      Sign in
                    </a>
                  )
                ) : (
                  <span className="text-faint">→</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
