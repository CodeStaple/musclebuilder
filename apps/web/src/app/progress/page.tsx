"use client";

export default function ProgressPage() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Progress</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-4 font-medium text-zinc-400">Body Weight</h2>
          <div className="flex h-32 items-end gap-1">
            {[78, 78.2, 77.8, 78.5, 78.1, 78.8, 79].map((w, i) => (
              <div key={i} className="flex-1 rounded-t bg-red-600/60" style={{ height: `${(w - 77) * 40}%` }} title={`${w}kg`} />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-4 font-medium text-zinc-400">Weekly Volume vs Target</h2>
          {["chest", "back", "legs"].map((m) => (
            <div key={m} className="mb-2">
              <div className="flex justify-between text-xs text-zinc-400"><span className="capitalize">{m}</span><span>14/16 sets</span></div>
              <div className="h-2 rounded bg-zinc-800"><div className="h-full rounded bg-red-600" style={{ width: "87%" }} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-zinc-800 p-4">
        <h2 className="mb-2 font-medium">Daily Check-in</h2>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-zinc-400">Energy (1-10)<input type="range" min={1} max={10} defaultValue={7} className="w-full" /></label>
          <label className="text-xs text-zinc-400">Sleep (hrs)<input type="number" defaultValue={7.5} className="w-full rounded bg-zinc-900 p-2 text-white" /></label>
          <label className="text-xs text-zinc-400">Mood (1-10)<input type="range" min={1} max={10} defaultValue={8} className="w-full" /></label>
        </div>
        <button className="mt-3 rounded bg-red-600 px-4 py-2 text-sm text-white">Save Check-in</button>
      </div>
    </div>
  );
}
