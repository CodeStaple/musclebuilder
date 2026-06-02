"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="p-6 text-center">
      <p className="text-red-400">{error.message}</p>
      <button type="button" onClick={reset} className="mt-4 rounded-lg bg-surface-2 px-4 py-2 text-sm text-foreground">
        Retry
      </button>
    </div>
  );
}
