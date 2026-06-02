"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Drawer } from "vaul";
import { AudioLines, Bot, Check, Copy, ImagePlus, Loader2, Mic, Plus, RotateCcw, Send, Square, Trash2, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/core/store";
import { api, apiForm } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { useChatStream } from "@/core/useChatStream";
import { useVoiceInput } from "@/core/useVoiceInput";
import { ConversationStage } from "./ConversationStage";
import { ToolResultBlock } from "./components/ToolResultBlock";

type ChatMessage = {
  role: "user" | "assistant" | "tool";
  content: string;
  reasoning?: string;
  toolName?: string;
  toolResult?: unknown;
  live?: boolean;
};

// Quick prompts tailored to whatever screen the user opened the coach from.
function quickPromptsFor(pathname: string | null): string[] {
  if (pathname?.startsWith("/avatar")) return ["What should I train today?", "Why is this muscle still sore?", "Suggest accessory work"];
  if (pathname?.startsWith("/nutrition")) return ["Log 200g chicken for lunch", "How much protein is left today?", "Suggest a high-protein snack"];
  if (pathname?.startsWith("/progress")) return ["How's my recovery?", "Am I progressing on bench?", "Should I deload?"];
  if (pathname?.startsWith("/workouts")) return ["What should I train today?", "Suggest my next set", "Swap an exercise"];
  return ["What should I train today?", "Log 200g chicken for lunch", "How's my recovery?", "Apply PPL template this week"];
}

type ChatSession = { id: string; summary?: string | null; created_at?: string };

type HistoryMessage = {
  role: string;
  content: string;
  reasoning?: string | null;
  tool_calls?: { name?: string } | null;
};

// A human label for a saved conversation: its summary, else its start date.
function sessionLabel(s: ChatSession): string {
  if (s.summary?.trim()) return s.summary.length > 28 ? `${s.summary.slice(0, 28)}…` : s.summary;
  if (s.created_at) {
    const d = new Date(s.created_at);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    }
  }
  return `Chat ${s.id.slice(0, 6)}`;
}

// Map persisted chat rows into the tray's render model. Assistant tool-call
// turns are stored with empty content — skip them so history reads cleanly.
function historyToMessages(rows: HistoryMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const r of rows) {
    if (r.role === "user") {
      out.push({ role: "user", content: r.content });
    } else if (r.role === "assistant") {
      if (r.content.trim()) out.push({ role: "assistant", content: r.content, reasoning: r.reasoning ?? undefined });
    } else if (r.role === "tool") {
      let result: unknown = r.content;
      try {
        result = JSON.parse(r.content);
      } catch {
        // keep raw string
      }
      out.push({ role: "tool", content: "", toolName: r.tool_calls?.name ?? "tool", toolResult: result });
    }
  }
  return out;
}

function MessageBubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  const [copied, setCopied] = useState(false);
  const isUser = role === "user";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable (e.g. insecure context) — silently ignore
    }
  };

  return (
    <div className={`group relative rounded-lg p-3 pr-9 text-sm ${isUser ? "ml-8 bg-red-900/30 text-red-100" : "mr-8 bg-surface text-foreground"}`}>
      <p className="whitespace-pre-wrap break-words">{content}</p>
      {content.trim() && (
        <button
          type="button"
          onClick={() => void copy()}
          className="absolute right-1.5 top-1.5 rounded-md p-1 text-muted opacity-0 transition hover:bg-black/30 hover:text-foreground focus:opacity-100 group-hover:opacity-100"
          aria-label={copied ? "Copied" : "Copy message"}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}

export function AiSideTray() {
  const open = useAppStore((s) => s.drawerOpen);
  const setOpen = useAppStore((s) => s.setDrawerOpen);
  const aiPrefill = useAppStore((s) => s.aiPrefill);
  const setAiPrefill = useAppStore((s) => s.setAiPrefill);
  const setCoachVoiceActive = useAppStore((s) => s.setCoachVoiceActive);
  const [voiceMode, setVoiceMode] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [model, setModel] = useState("llama-3.3-70b-versatile");
  const [tokenEstimate, setTokenEstimate] = useState(0);
  const [lastUserMsg, setLastUserMsg] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);
  const { streaming, run, stop } = useChatStream();
  const voice = useVoiceInput();
  const pathname = usePathname();
  const authed = useIsAuthed();
  const qc = useQueryClient();
  // The session whose history is currently shown — guards against races where a
  // slow history fetch resolves after the user has switched to another session.
  const loadedSessionRef = useRef<string | null>(null);
  const quickPrompts = useMemo(() => quickPromptsFor(pathname), [pathname]);

  const toggleVoice = async () => {
    if (voice.state === "recording") {
      const text = await voice.stop();
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
    } else if (voice.state === "idle") {
      await voice.start();
    }
  };

  const { data: sessions } = useQuery({
    queryKey: ["chat-sessions"],
    queryFn: () =>
      api<Array<{ id: string; summary?: string | null; created_at?: string }>>("/chat/sessions"),
    enabled: open && authed,
  });

  // Load a past conversation's messages into the tray.
  const loadSession = useCallback(async (id: string) => {
    setSessionId(id);
    loadedSessionRef.current = id;
    setLoadingHistory(true);
    try {
      const rows = await api<HistoryMessage[]>(`/chat/sessions/${id}/messages`);
      if (loadedSessionRef.current === id) setMessages(historyToMessages(rows));
    } catch {
      if (loadedSessionRef.current === id) setMessages([]);
    } finally {
      if (loadedSessionRef.current === id) setLoadingHistory(false);
    }
  }, []);

  const newSession = async () => {
    const s = await api<{ id: string }>("/chat/sessions", { method: "POST" });
    loadedSessionRef.current = s.id;
    setSessionId(s.id);
    setMessages([]);
    qc.invalidateQueries({ queryKey: ["chat-sessions"] });
  };

  const deleteSession = async (id: string) => {
    await api(`/chat/sessions/${id}`, { method: "DELETE" });
    const remaining = (sessions ?? []).filter((s) => s.id !== id);
    qc.invalidateQueries({ queryKey: ["chat-sessions"] });
    if (sessionId === id) {
      if (remaining[0]) {
        await loadSession(remaining[0].id);
      } else {
        loadedSessionRef.current = null;
        setSessionId(null);
        setMessages([]);
      }
    }
  };

  // On open, restore the most recent conversation if none is active yet.
  useEffect(() => {
    if (open && !sessionId && sessions?.[0]) void loadSession(sessions[0].id);
  }, [open, sessionId, sessions, loadSession]);

  // Pause the heavy dashboard arena only while the voice coach is actually shown.
  useEffect(() => {
    setCoachVoiceActive(voiceMode && open);
    return () => setCoachVoiceActive(false);
  }, [voiceMode, open, setCoachVoiceActive]);

  const runStream = useCallback(
    async (userMsg: string, context?: Record<string, unknown>) => {
      setLastUserMsg(userMsg);
      setTokenEstimate((t) => t + Math.ceil(userMsg.length / 4));
      let reasoning = "";
      let errored = false;
      let createdNew = false;
      const assistant = await run(
        { message: userMsg, session_id: sessionId, model, context },
        {
          onSession: (id) => {
            // Track the (possibly freshly created) session so follow-ups and
            // history loads target the same conversation.
            if (id !== sessionId) {
              createdNew = !sessionId;
              loadedSessionRef.current = id;
              setSessionId(id);
            }
          },
          onContent: (full) => {
            setMessages((m) => {
              const last = m[m.length - 1];
              if (last && last.role === "assistant" && last.live) {
                return [...m.slice(0, -1), { ...last, content: full, reasoning }];
              }
              return [...m, { role: "assistant", content: full, reasoning, live: true }];
            });
          },
          onReasoning: (d) => {
            reasoning += d;
          },
          onToolResult: (name, result) => {
            setMessages((m) => [...m, { role: "tool", content: "", toolName: name, toolResult: result }]);
          },
          onError: () => {
            errored = true;
          },
        },
      );
      setMessages((m) => {
        const cleared = m.map((x) => (x.live ? { ...x, live: false } : x));
        if (errored && !assistant) {
          return [...cleared, { role: "assistant", content: "AI unavailable — add your Groq API key in Settings, or try again." }];
        }
        return cleared;
      });
      // A brand-new conversation now exists server-side — surface it in history.
      if (createdNew) qc.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
    [sessionId, model, run, qc],
  );

  // Consume a cross-feature prefill: auto-ask the seeded prompt with screen context.
  useEffect(() => {
    if (!open || !aiPrefill) return;
    const { prompt, context } = aiPrefill;
    setAiPrefill(null);
    if (prompt) {
      setMessages((m) => [...m, { role: "user", content: prompt }]);
      void runStream(prompt, context);
    }
  }, [open, aiPrefill, setAiPrefill, runStream]);

  // Confirm a write tool's preview: re-ask so the model re-calls with confirm=true.
  const handleConfirm = useCallback(() => {
    const msg = "Yes, confirm and proceed.";
    setMessages((m) => [...m, { role: "user", content: msg }]);
    void runStream(msg);
  }, [runStream]);

  const send = async () => {
    if (!input.trim() || streaming) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    await runStream(userMsg);
  };

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const result = await apiForm<Record<string, unknown>>("/nutrition/photo", fd);
    setMessages((m) => [
      ...m,
      { role: "assistant", content: `Photo: ${String(result.name)} (~${String(result.grams_estimate)}g). Say "log it" to confirm.` },
    ]);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg hover:bg-red-500 md:bottom-6 md:right-6"
          aria-label="Open AI coach"
        >
          <Bot className="h-6 w-6" />
        </button>
      )}
      <Drawer.Root open={open} onOpenChange={setOpen} direction="right">
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-overlay" />
          <Drawer.Content className="fixed bottom-0 right-0 top-0 z-50 flex w-full flex-col border-l border-border bg-background sm:max-w-md">
            <div className="flex items-center gap-2 border-b border-border px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3">
              <h2 className="font-semibold text-foreground">AI Coach</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                aria-label="Minimize coach"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
              <select
                value={sessionId ?? ""}
                onChange={(e) => void loadSession(e.target.value)}
                className="max-w-[150px] rounded bg-surface px-2 py-1 text-xs text-muted"
                aria-label="Chat history"
              >
                {!sessionId && <option value="">New chat</option>}
                {(sessions ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {sessionLabel(s)}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => void newSession()} className="rounded bg-surface-2 p-1.5 text-muted hover:bg-surface-2" aria-label="New chat">
                <Plus className="h-4 w-4" />
              </button>
              {sessionId && (
                <button
                  type="button"
                  onClick={() => void deleteSession(sessionId)}
                  className="rounded bg-surface-2 p-1.5 text-muted hover:bg-red-900/50 hover:text-red-300"
                  aria-label="Delete this chat"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <select value={model} onChange={(e) => setModel(e.target.value)} className="ml-auto rounded bg-surface px-2 py-1 text-xs text-muted" aria-label="Model">
                <option value="llama-3.3-70b-versatile">Llama 3.3 70B</option>
                <option value="llama-3.1-8b-instant">Llama 3.1 8B</option>
              </select>
            </div>
            {voiceMode ? (
              <ConversationStage
                sessionId={sessionId}
                model={model}
                onUserMessage={(t) => setMessages((m) => [...m, { role: "user", content: t }])}
                onAssistantMessage={(t) => setMessages((m) => [...m, { role: "assistant", content: t }])}
                onExit={() => setVoiceMode(false)}
              />
            ) : (
            <>
            <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setInput(p);
                  }}
                  className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs text-muted hover:text-foreground"
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite">
              {loadingHistory && messages.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-subtle">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
                </div>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-xs text-faint">
                  No messages yet. Ask the coach anything, or pick a past chat above.
                </p>
              ) : (
                messages.map((m, i) =>
                  m.role === "tool" ? (
                    <ToolResultBlock key={i} name={m.toolName ?? "tool"} result={m.toolResult} onConfirm={handleConfirm} />
                  ) : (
                    <MessageBubble key={i} role={m.role} content={m.content} />
                  ),
                )
              )}
            </div>
            <div className="border-t border-border px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <p className="mb-2 text-xs text-faint">~{tokenEstimate} tokens (est.)</p>
              {voice.error && <p className="mb-2 text-xs text-red-400">{voice.error}</p>}
              <div className="flex gap-2">
                <label className="cursor-pointer rounded-lg bg-surface-2 p-2 text-muted" aria-label="Upload meal photo">
                  <ImagePlus className="h-5 w-5" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
                </label>
                <button
                  type="button"
                  onClick={() => setVoiceMode(true)}
                  className="rounded-lg bg-surface-2 p-2 text-muted hover:bg-surface-2"
                  aria-label="Talk to coach"
                >
                  <AudioLines className="h-5 w-5" />
                </button>
                {voice.supported && (
                  <button
                    type="button"
                    onClick={() => void toggleVoice()}
                    disabled={voice.state === "transcribing"}
                    className={`rounded-lg p-2 disabled:opacity-60 ${
                      voice.state === "recording" ? "animate-pulse bg-red-600 text-white" : "bg-surface-2 text-muted"
                    }`}
                    aria-label={voice.state === "recording" ? "Stop recording" : "Record voice message"}
                    aria-pressed={voice.state === "recording"}
                  >
                    {voice.state === "transcribing" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}
                  </button>
                )}
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void send()}
                  placeholder={voice.state === "recording" ? "Listening…" : voice.state === "transcribing" ? "Transcribing…" : "Ask coach…"}
                  className="min-w-0 flex-1 rounded-lg bg-surface px-3 py-2 text-base text-foreground placeholder:text-subtle sm:text-sm"
                />
                {streaming ? (
                  <button type="button" onClick={() => stop()} className="rounded-lg bg-surface-2 p-2 text-muted" aria-label="Stop">
                    <Square className="h-5 w-5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => lastUserMsg && void runStream(lastUserMsg)}
                      className="rounded-lg bg-surface-2 p-2 text-muted"
                      aria-label="Retry last"
                    >
                      <RotateCcw className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => void send()} className="rounded-lg bg-red-600 p-2 text-white" aria-label="Send">
                      <Send className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            </>
            )}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
