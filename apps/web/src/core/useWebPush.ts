"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/core/api-client";

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buf = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return buf;
}

type PushState = "unsupported" | "default" | "granted" | "denied" | "subscribed";

export function useWebPush() {
  const [state, setState] = useState<PushState>("default");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? "subscribed" : (Notification.permission as PushState)))
      .catch(() => setState(Notification.permission as PushState));
  }, []);

  const subscribe = useCallback(async () => {
    if (state === "unsupported") return false;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission as PushState);
        return false;
      }
      const { public_key, configured } = await api<{ public_key: string; configured: boolean }>(
        "/push/vapid-public-key",
      );
      if (!configured || !public_key) {
        setState("granted");
        return false;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToArrayBuffer(public_key),
      });
      const json = sub.toJSON();
      await api("/me/devices", {
        method: "POST",
        body: JSON.stringify({
          platform: "web",
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      setState("subscribed");
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }, [state]);

  const unsubscribe = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api("/me/devices", {
          method: "DELETE",
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("default");
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, subscribe, unsubscribe };
}
