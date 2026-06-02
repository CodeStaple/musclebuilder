"use client";

import { useOfflineQueue } from "@/core/useOfflineQueue";

export function OfflineBanner() {
  const { online, pending } = useOfflineQueue();
  if (online && pending === 0) return null;
  return (
    <div className="border-b border-border bg-surface px-4 py-2 text-center text-xs text-muted" role="status">
      {!online ? "Offline — changes will sync when back online." : `Syncing ${pending} queued action(s)…`}
    </div>
  );
}
