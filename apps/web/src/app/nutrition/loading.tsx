export default function Loading() {
  return (
    <div className="space-y-4 p-6">
      <div className="h-8 w-40 animate-pulse rounded bg-surface-2" />
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-surface" />
        ))}
      </div>
    </div>
  );
}
