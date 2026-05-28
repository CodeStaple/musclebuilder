"use client";

import { useState, useRef } from "react";
import { Drawer } from "vaul";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { Bot, Send, Square } from "lucide-react";
import { useAppStore } from "@/core/store";
import { getToken } from "@/core/api-client";

interface Message {
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
}

export function AiSideTray() {
  const open = useAppStore((s) => s.drawerOpen);
  const setOpen = useAppStore((s) => s.setDrawerOpen);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const [reasoningEffort, setReasoningEffort] = useState("medium");
  const abortRef = useRef<AbortController | null>(null);

  const send = async () => {
    if (!input.trim() || streaming) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    setStreaming(true);
    let assistant = "";
    let reasoning = "";
    abortRef.current = new AbortController();

    try {
      await fetchEventSource(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken() || ""}`,
        },
        body: JSON.stringify({ message: userMsg, reasoning_effort: reasoningEffort }),
        signal: abortRef.current.signal,
        onmessage(ev) {
          if (ev.data === "[DONE]") return;
          const chunk = JSON.parse(ev.data);
          if (chunk.type === "content") assistant += chunk.delta;
          if (chunk.type === "reasoning") reasoning += chunk.delta;
          setMessages((m) => {
            const rest = m.filter((x) => x.role !== "assistant" || x !== m[m.length - 1]);
            return [...rest.slice(0, -1), ...m.slice(-1).map(() => ({ role: "assistant" as const, content: assistant, reasoning }))];
          });
        },
      });
    } catch {
      if (!assistant) assistant = "AI unavailable — configure GROQ_API_KEY.";
    }
    setMessages((m) => [...m.filter((x) => x.role === "user"), { role: "assistant", content: assistant, reasoning }]);
    setStreaming(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg hover:bg-red-500"
        aria-label="Open AI coach"
      >
        <Bot className="h-6 w-6" />
      </button>
      <Drawer.Root open={open} onOpenChange={setOpen} direction="right">
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/40" />
          <Drawer.Content className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col bg-zinc-950 border-l border-zinc-800">
            <div className="flex items-center justify-between border-b border-zinc-800 p-4">
              <h2 className="font-semibold text-white">AI Coach</h2>
              <div className="flex gap-2">
                <select value={reasoningEffort} onChange={(e) => setReasoningEffort(e.target.value)} className="rounded bg-zinc-900 px-2 py-1 text-xs text-zinc-300">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
                <button onClick={() => setShowReasoning(!showReasoning)} className="text-xs text-zinc-400">{showReasoning ? "Hide" : "Show"} reasoning</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={`rounded-lg p-3 text-sm ${m.role === "user" ? "ml-8 bg-red-900/30 text-red-100" : "mr-8 bg-zinc-900 text-zinc-200"}`}>
                  {showReasoning && m.reasoning && (
                    <details className="mb-2 text-xs text-zinc-500">
                      <summary>Reasoning</summary>
                      <pre className="whitespace-pre-wrap">{m.reasoning}</pre>
                    </details>
                  )}
                  {m.content}
                </div>
              ))}
            </div>
            <div className="border-t border-zinc-800 p-4">
              <div className="flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Ask about workouts, nutrition, recovery…"
                  className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                />
                {streaming ? (
                  <button onClick={() => abortRef.current?.abort()} className="rounded-lg bg-zinc-800 p-2 text-zinc-300"><Square className="h-5 w-5" /></button>
                ) : (
                  <button onClick={send} className="rounded-lg bg-red-600 p-2 text-white"><Send className="h-5 w-5" /></button>
                )}
              </div>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
