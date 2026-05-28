"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Drawer } from "vaul";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { Bot, ImagePlus, Plus, RotateCcw, Send, Square } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/core/store";
import { api, apiForm, getToken } from "@/core/api-client";
import { ToolResultBlock } from "./components/ToolResultBlock";

type ChatMessage = {
  role: "user" | "assistant" | "tool";
  content: string;
  reasoning?: string;
  toolName?: string;
  toolResult?: unknown;
};

const QUICK_PROMPTS = [
  "What should I train today?",
  "Log 200g chicken for lunch",
  "Apply PPL template this week",
  "How's my recovery?",
];

export function AiSideTray() {
  const open = useAppStore((s) => s.drawerOpen);
  const setOpen = useAppStore((s) => s.setDrawerOpen);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [model, setModel] = useState("llama-3.3-70b-versatile");
  const [tokenEstimate, setTokenEstimate] = useState(0);
  const [lastUserMsg, setLastUserMsg] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const { data: sessions } = useQuery({
    queryKey: ["chat-sessions"],
    queryFn: () => api<Array<{ id: string; title?: string; updated_at?: string }>>("/chat/sessions"),
    enabled: open && !!getToken(),
  });

  const newSession = async () => {
    const s = await api<{ id: string }>("/chat/sessions", { method: "POST" });
    setSessionId(s.id);
    setMessages([]);
  };

  useEffect(() => {
    if (open && !sessionId && sessions?.[0]) setSessionId(sessions[0].id);
  }, [open, sessionId, sessions]);

  const runStream = useCallback(
    async (userMsg: string) => {
      setStreaming(true);
      setLastUserMsg(userMsg);
      let assistant = "";
      let reasoning = "";
      abortRef.current = new AbortController();
      setTokenEstimate((t) => t + Math.ceil(userMsg.length / 4));

      try {
        await fetchEventSource(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/chat/stream`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken() || ""}`,
          },
          body: JSON.stringify({
            message: userMsg,
            session_id: sessionId,
            model,
            reasoning_effort: "medium",
          }),
          signal: abortRef.current.signal,
          onmessage(ev) {
            if (ev.data === "[DONE]") return;
            const chunk = JSON.parse(ev.data);
            if (chunk.type === "content") {
              assistant += chunk.delta;
              setMessages((m) => {
                const base = m.filter((x) => x.role !== "assistant" || !x.content.startsWith("__stream"));
                return [...base, { role: "assistant", content: assistant, reasoning }];
              });
            }
            if (chunk.type === "reasoning") reasoning += chunk.delta;
            if (chunk.type === "tool_result") {
              setMessages((m) => [
                ...m,
                { role: "tool", content: "", toolName: chunk.name, toolResult: chunk.result },
              ]);
            }
          },
        });
      } catch {
        if (!assistant) assistant = "AI unavailable — check GROQ_API_KEY or try again.";
      }

      setMessages((m) => {
        const withoutStream = m.filter((x) => !(x.role === "assistant" && x.content === assistant && m.indexOf(x) !== m.length - 1));
        return [...withoutStream.filter((x) => x.role !== "assistant" || x.content !== assistant), { role: "assistant", content: assistant, reasoning }];
      });
      setStreaming(false);
    },
    [sessionId, model],
  );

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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg hover:bg-red-500"
        aria-label="Open AI coach"
      >
        <Bot className="h-6 w-6" />
      </button>
      <Drawer.Root open={open} onOpenChange={setOpen} direction="right">
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/40" />
          <Drawer.Content className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950">
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 p-4">
              <h2 className="font-semibold text-white">AI Coach</h2>
              <select
                value={sessionId ?? ""}
                onChange={(e) => setSessionId(e.target.value)}
                className="max-w-[140px] rounded bg-zinc-900 px-2 py-1 text-xs text-zinc-300"
                aria-label="Chat session"
              >
                {(sessions ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title || s.id.slice(0, 8)}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => void newSession()} className="rounded bg-zinc-800 p-1.5 text-zinc-300" aria-label="New chat">
                <Plus className="h-4 w-4" />
              </button>
              <select value={model} onChange={(e) => setModel(e.target.value)} className="rounded bg-zinc-900 px-2 py-1 text-xs text-zinc-300" aria-label="Model">
                <option value="llama-3.3-70b-versatile">Llama 3.3 70B</option>
                <option value="llama-3.1-8b-instant">Llama 3.1 8B</option>
              </select>
            </div>
            <div className="flex gap-2 overflow-x-auto border-b border-zinc-800 px-4 py-2">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setInput(p);
                  }}
                  className="shrink-0 rounded-full bg-zinc-900 px-3 py-1 text-xs text-zinc-400 hover:text-white"
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite">
              {messages.map((m, i) =>
                m.role === "tool" ? (
                  <ToolResultBlock key={i} name={m.toolName ?? "tool"} result={m.toolResult} />
                ) : (
                  <div
                    key={i}
                    className={`rounded-lg p-3 text-sm ${m.role === "user" ? "ml-8 bg-red-900/30 text-red-100" : "mr-8 bg-zinc-900 text-zinc-200"}`}
                  >
                    {m.content}
                  </div>
                ),
              )}
            </div>
            <div className="border-t border-zinc-800 p-4">
              <p className="mb-2 text-xs text-zinc-600">~{tokenEstimate} tokens (est.)</p>
              <div className="flex gap-2">
                <label className="cursor-pointer rounded-lg bg-zinc-800 p-2 text-zinc-300" aria-label="Upload meal photo">
                  <ImagePlus className="h-5 w-5" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
                </label>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void send()}
                  placeholder="Ask coach…"
                  className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                />
                {streaming ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-lg bg-zinc-800 p-2 text-zinc-300" aria-label="Stop">
                    <Square className="h-5 w-5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => lastUserMsg && void runStream(lastUserMsg)}
                      className="rounded-lg bg-zinc-800 p-2 text-zinc-300"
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
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
