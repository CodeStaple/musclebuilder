"use client";

import { useCallback, useRef, useState } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { getAccessTokenSafe } from "@/core/api-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type ToolCallDelta = {
  index?: number;
  id?: string | null;
  name?: string | null;
  arguments?: string;
};

export type ChatStreamBody = {
  message: string;
  session_id?: string | null;
  model?: string;
  reasoning_effort?: string;
  mode?: "coach" | "onboarding";
  /** Optional screen context (selected muscle, current exercise, readiness band, …). */
  context?: Record<string, unknown>;
};

export type ChatStreamEvents = {
  /** full accumulated assistant text + the latest delta */
  onContent?: (full: string, delta: string) => void;
  onReasoning?: (delta: string) => void;
  onToolCall?: (delta: ToolCallDelta) => void;
  onToolResult?: (name: string, result: unknown) => void;
  /** the (possibly freshly created) session id this turn was persisted under */
  onSession?: (sessionId: string) => void;
  onError?: () => void;
};

/**
 * Shared SSE client for the /chat/stream endpoint. Used by both the global AI
 * tray and the onboarding flow so the streaming/abort behavior stays in sync.
 * Callers own their own message state and react to the event callbacks.
 */
export function useChatStream() {
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (body: ChatStreamBody, events: ChatStreamEvents): Promise<string> => {
    setStreaming(true);
    let assistant = "";
    abortRef.current = new AbortController();
    const accessToken = await getAccessTokenSafe();
    try {
      await fetchEventSource(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken || ""}`,
        },
        body: JSON.stringify({ reasoning_effort: "medium", ...body }),
        signal: abortRef.current.signal,
        openWhenHidden: true,
        onmessage(ev) {
          if (ev.data === "[DONE]") return;
          let chunk: { type?: string; delta?: string; name?: string; result?: unknown; session_id?: string };
          try {
            chunk = JSON.parse(ev.data);
          } catch {
            return;
          }
          if (chunk.type === "session") {
            if (chunk.session_id) events.onSession?.(chunk.session_id);
          } else if (chunk.type === "content") {
            assistant += chunk.delta ?? "";
            events.onContent?.(assistant, chunk.delta ?? "");
          } else if (chunk.type === "reasoning") {
            events.onReasoning?.(chunk.delta ?? "");
          } else if (chunk.type === "tool_call") {
            events.onToolCall?.((chunk as { delta: ToolCallDelta }).delta);
          } else if (chunk.type === "tool_result") {
            events.onToolResult?.(chunk.name ?? "tool", chunk.result);
          }
        },
        onerror(err) {
          throw err;
        },
      });
    } catch {
      events.onError?.();
    }
    setStreaming(false);
    return assistant;
  }, []);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { streaming, run, stop };
}
