"use client";

const labelize = (id: string) =>
  id
    .replace(/_/g, " ")
    .replace(/\b(\w)/g, (c) => c.toUpperCase());

export function MuscleActivationBar({
  muscles,
  freshness,
}: {
  muscles: Record<string, number>;
  freshness?: Record<string, number>;
}) {
  const rows = Object.entries(muscles)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (rows.length === 0) return null;

  return (
    <div className="space-y-1.5">
      {rows.map(([id, weight]) => {
        const fresh = freshness?.[id];
        const activation = Math.round(weight * 100);
        const freshPct = fresh != null ? Math.round(fresh * 100) : null;
        return (
          <div key={id} className="text-xs">
            <div className="flex items-center justify-between text-zinc-400">
              <span>{labelize(id)}</span>
              <span className="font-mono text-zinc-500">
                {activation}%
                {freshPct != null && (
                  <span className="ml-2 text-zinc-600">{freshPct}% fresh</span>
                )}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-700 to-red-400"
                style={{ width: `${activation}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
