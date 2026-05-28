"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api-client";

type QueuedOp = { id: string; path: string; method: string; body: string };

const KEY = "mb_offline_queue";

function load(): QueuedOp[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function save(ops: QueuedOp[]) {
  localStorage.setItem(KEY, JSON.stringify(ops));
}

export function useOfflineQueue() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    setPending(load().length);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const flush = useCallback(async () => {
    const ops = load();
    const remain: QueuedOp[] = [];
    for (const op of ops) {
      try {
        await api(op.path, { method: op.method, body: op.body });
      } catch {
        remain.push(op);
      }
    }
    save(remain);
    setPending(remain.length);
  }, []);

  useEffect(() => {
    if (online && pending > 0) void flush();
  }, [online, pending, flush]);

  const enqueue = useCallback((path: string, method: string, body: object) => {
    const ops = load();
    ops.push({ id: crypto.randomUUID(), path, method, body: JSON.stringify(body) });
    save(ops);
    setPending(ops.length);
  }, []);

  return { online, pending, enqueue, flush };
}
