"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Check, Send, Sparkles } from "lucide-react";
import { api } from "@/core/api-client";
import { useChatStream } from "@/core/useChatStream";
import { track } from "@/core/analytics";

type Msg = {
  role: "user" | "assistant" | "tool";
  content: string;
  live?: boolean;
  toolName?: string;
  result?: ConfirmResult | Record<string, unknown> | null;
};

type ConfirmResult = {
  status?: string;
  tool?: string;
  args?: Record<string, unknown>;
  done?: boolean;
};

type SetupStatus = {
  has_goal: boolean;
  has_gym_profile: boolean;
  has_logged_workout: boolean;
  has_logged_meal: boolean;
  has_ios_pairing: boolean;
};

type Preset = { id: string; name: string };
type Template = { id: string; name: string };

const GOALS = ["hypertrophy", "strength", "cut", "recomp", "maintain"];

const KICKOFF = "Hi! I just signed up. Help me get set up.";

function summarizeConfirm(tool: string | undefined, args: Record<string, unknown> = {}): string {
  switch (tool) {
    case "set_goal":
      return `set my goal to ${args.type}`;
    case "set_gym_preset":
      return `use the "${args.preset_id}" equipment preset`;
    case "apply_schedule_template":
      return `apply the "${args.template_id}" weekly schedule`;
    case "update_profile":
      return `update my profile (${Object.entries(args)
        .filter(([k]) => k !== "confirm")
        .map(([k, v]) => `${k}: ${v}`)
        .join(", ")})`;
    case "log_checkin":
      return "save my baseline check-in";
    default:
      return "do that";
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { streaming, run } = useChatStream();

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [done, setDone] = useState(false);
  const [localDone, setLocalDone] = useState<Set<string>>(new Set());
  const sessionRef = useRef<string | null>(null);
  const startedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const { data: status } = useQuery({
    queryKey: ["setup-status"],
    queryFn: () => api<SetupStatus>("/me/setup-status"),
    retry: false,
  });
  const { data: presets } = useQuery({
    queryKey: ["equipment-presets"],
    queryFn: () => api<Preset[]>("/equipment/presets"),
    retry: false,
  });
  const { data: templates } = useQuery({
    queryKey: ["schedule-templates"],
    queryFn: () => api<Template[]>("/schedule/templates"),
    retry: false,
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendTurn = useCallback(
    async (text: string, opts: { hideUser?: boolean } = {}) => {
      if (streaming) return;
      if (!sessionRef.current) {
        try {
          const s = await api<{ id: string }>("/chat/sessions", { method: "POST" });
          sessionRef.current = s.id;
        } catch {
          /* session optional — stream can create one server-side */
        }
      }
      if (!opts.hideUser) setMessages((m) => [...m, { role: "user", content: text }]);

      await run(
        { message: text, session_id: sessionRef.current, mode: "onboarding" },
        {
          onContent: (full) => {
            setMessages((m) => {
              const last = m[m.length - 1];
              if (last && last.role === "assistant" && last.live) {
                return [...m.slice(0, -1), { ...last, content: full }];
              }
              return [...m, { role: "assistant", content: full, live: true }];
            });
          },
          onToolResult: (name, result) => {
            const r = (result ?? {}) as ConfirmResult;
            if (name === "finish_onboarding" && r.done) {
              setDone(true);
              track("onboarding_complete");
            }
            // Surface confirm prompts + successful writes as cards; hide pure reads.
            const isConfirm = r.status === "confirm_required";
            const isWrite = ["set", "applied", "updated", "logged"].some((k) => (r as Record<string, unknown>)[k]);
            if (isConfirm || isWrite) {
              setMessages((m) => [...m, { role: "tool", content: "", toolName: name, result: r }]);
            }
            if (isWrite) {
              const step = { set_goal: "goal", set_gym_preset: "gym", apply_schedule_template: "schedule" }[name];
              if (step) setLocalDone((d) => new Set(d).add(step));
            }
            qc.invalidateQueries({ queryKey: ["setup-status"] });
          },
        },
      );
      setMessages((m) => m.map((x) => (x.live ? { ...x, live: false } : x)));
    },
    [run, streaming, qc],
  );

  // Kick off the conversation once.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void sendTurn(KICKOFF, { hideUser: true });
  }, [sendTurn]);

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    void sendTurn(text);
  };

  const confirmAction = (tool: string | undefined, args: Record<string, unknown> = {}) => {
    void sendTurn(`Yes, please ${summarizeConfirm(tool, args)}.`);
  };

  const goalDone = !!status?.has_goal || localDone.has("goal");
  const gymDone = !!status?.has_gym_profile || localDone.has("gym");
  const planDone = !!status?.has_logged_workout || localDone.has("schedule");

  // Contextual quick replies based on what's still missing.
  const chips: { label: string; send: string }[] = (() => {
    if (!status) return [];
    if (!goalDone) return GOALS.map((g) => ({ label: g, send: `My goal is ${g}.` }));
    if (!gymDone)
      return (presets ?? []).slice(0, 5).map((p) => ({ label: p.name, send: `Use equipment preset ${p.id} (${p.name}).` }));
    if (!planDone)
      return [
        ...(templates ?? []).slice(0, 4).map((t) => ({ label: t.name, send: `Apply schedule template ${t.id} (${t.name}).` })),
        { label: "Skip schedule", send: "Let's skip the schedule for now." },
      ];
    return [
      { label: "Quick check-in", send: "I'd like to log a baseline check-in." },
      { label: "I'm done", send: "I think I'm all set — let's finish." },
    ];
  })();

  const steps = [
    { done: goalDone, label: "Goal" },
    { done: gymDone, label: "Gym" },
    { done: planDone, label: "Plan" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header + progress */}
      <div className="border-b border-border px-4 py-3">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">Your AI coach</p>
            <p className="text-xs text-subtle">Let&apos;s get you set up</p>
          </div>
          <div className="flex gap-1.5">
            {steps.map((s) => (
              <span
                key={s.label}
                title={s.label}
                className={`h-1.5 w-6 rounded-full ${s.done ? "bg-red-500" : "bg-surface-2"}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Conversation */}
      <div ref={scrollRef} className="mx-auto w-full max-w-xl flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) =>
          m.role === "tool" ? (
            <OnboardingToolCard
              key={i}
              name={m.toolName ?? ""}
              result={(m.result ?? {}) as ConfirmResult}
              onConfirm={confirmAction}
              disabled={streaming}
            />
          ) : (
            <div
              key={i}
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === "user"
                  ? "ml-auto bg-red-900/30 text-red-50"
                  : "mr-auto bg-surface text-foreground"
              }`}
            >
              {m.content || (m.live ? "…" : "")}
            </div>
          ),
        )}
      </div>

      {/* Done CTA */}
      {done && (
        <div className="mx-auto w-full max-w-xl px-4 pb-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            <Sparkles className="h-4 w-4" /> Go to your dashboard
          </button>
        </div>
      )}

      {/* Quick replies + input */}
      <div className="border-t border-border p-4">
        <div className="mx-auto w-full max-w-xl">
          {chips.length > 0 && !done && (
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  disabled={streaming}
                  onClick={() => sendTurn(c.send)}
                  className="shrink-0 rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs capitalize text-foreground hover:border-red-700 disabled:opacity-50"
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder={streaming ? "Coach is typing…" : "Type your answer…"}
              disabled={streaming}
              className="flex-1 rounded-lg bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-subtle disabled:opacity-60"
            />
            <button
              type="button"
              onClick={send}
              disabled={streaming || !input.trim()}
              className="rounded-lg bg-red-600 p-2.5 text-white hover:bg-red-500 disabled:opacity-50"
              aria-label="Send"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-2 text-center">
            <Link href="/" className="text-xs text-subtle hover:text-muted">
              Skip for now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function OnboardingToolCard({
  name,
  result,
  onConfirm,
  disabled,
}: {
  name: string;
  result: ConfirmResult;
  onConfirm: (tool: string | undefined, args: Record<string, unknown>) => void;
  disabled: boolean;
}) {
  if (result.status === "confirm_required") {
    const args = (result.args ?? {}) as Record<string, unknown>;
    return (
      <div className="mr-auto max-w-[90%] rounded-2xl border border-amber-700/40 bg-amber-950/20 px-4 py-3">
        <p className="text-sm text-amber-100 capitalize">{summarizeConfirm(result.tool ?? name, args)}?</p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirm(result.tool ?? name, args)}
            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
          >
            <Check className="mr-1 inline h-3 w-3" /> Confirm
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="mr-auto flex max-w-[90%] items-center gap-2 rounded-xl border border-emerald-800/40 bg-emerald-950/20 px-3 py-1.5 text-xs text-emerald-300">
      <Check className="h-3.5 w-3.5" /> Saved
    </div>
  );
}
