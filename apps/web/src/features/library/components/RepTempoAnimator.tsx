"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

type RepPattern = {
  label: string;
  count: number;
  tempo: string;
  intensity_factor: number;
  rest_after_s?: number;
};

type Props = {
  pattern: RepPattern[];
};

/**
 * Parse a tempo string "eccentric-pause_bottom-concentric-pause_top"
 * (e.g. "3-1-1" → [3,1,1,0]) into a phases array in seconds.
 * "X" means explosive (~0.4 s).
 */
function parseTempo(t: string): number[] {
  const parts = t.split("-").map((p) => (p.toUpperCase() === "X" ? 0.4 : Number(p) || 0));
  while (parts.length < 4) parts.push(0);
  return parts.slice(0, 4);
}

/** Total seconds of one rep at a given tempo */
function repDuration(tempo: string): number {
  return parseTempo(tempo).reduce((a, b) => a + b, 0) || 2;
}

export function RepTempoAnimator({ pattern }: Props) {
  const [playing, setPlaying] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [repIndex, setRepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startTsRef = useRef<number | null>(null);

  const phases = pattern;
  const currentPhase = phases[phaseIndex];

  const tempoSecs = useMemo(
    () => (currentPhase ? parseTempo(currentPhase.tempo) : [2, 0, 1, 0]),
    [currentPhase],
  );
  const repDur = useMemo(() => tempoSecs.reduce((a, b) => a + b, 0) || 2, [tempoSecs]);

  const phaseRepCount = currentPhase?.count ?? 0;
  const phaseDuration =
    repDur * phaseRepCount + (currentPhase?.rest_after_s ?? 0);

  // Within-rep progress for the bar visualization
  const repElapsed = elapsed % repDur;
  let phaseLabel = "Eccentric";
  let phaseColor = "#ef4444";
  {
    let accumulator = 0;
    const labels = ["Eccentric", "Bottom pause", "Concentric", "Top pause"];
    const colors = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"];
    for (let i = 0; i < tempoSecs.length; i += 1) {
      accumulator += tempoSecs[i];
      if (repElapsed < accumulator) {
        phaseLabel = labels[i];
        phaseColor = colors[i];
        break;
      }
    }
  }

  // The bar height: simulate bar travel using piecewise eccentric → pause → concentric
  const barFraction = useMemo(() => {
    let t = repElapsed;
    const [ecc, bot, con, top] = tempoSecs;
    if (t < ecc) return 1 - t / Math.max(ecc, 0.001);
    t -= ecc;
    if (t < bot) return 0;
    t -= bot;
    if (t < con) return t / Math.max(con, 0.001);
    t -= con;
    if (t < top) return 1;
    return 1;
  }, [repElapsed, tempoSecs]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      startTsRef.current = null;
      return;
    }
    const step = (ts: number) => {
      if (startTsRef.current == null) startTsRef.current = ts - elapsed * 1000;
      const e = (ts - startTsRef.current) / 1000;
      setElapsed(e);
      // Advance phase / rep
      const completedReps = Math.floor(e / repDur);
      const newRepIndex = Math.min(completedReps, phaseRepCount);
      if (newRepIndex !== repIndex) setRepIndex(newRepIndex);
      if (e >= phaseDuration && phaseIndex < phases.length - 1) {
        setPhaseIndex((idx) => idx + 1);
        setRepIndex(0);
        setElapsed(0);
        startTsRef.current = null;
      } else if (e >= phaseDuration && phaseIndex === phases.length - 1) {
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, phaseIndex, repDur, phaseDuration, phases.length, phaseRepCount]);

  const reset = () => {
    setPlaying(false);
    setPhaseIndex(0);
    setRepIndex(0);
    setElapsed(0);
    startTsRef.current = null;
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/80 to-zinc-950 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-500">Rep Tempo Animator</p>
          <h3 className="mt-0.5 text-sm font-medium text-white">
            {currentPhase?.label ?? "Idle"}
            <span className="ml-2 font-mono text-xs text-zinc-500">
              {currentPhase ? `${repIndex}/${currentPhase.count}` : ""}
            </span>
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="rounded-lg bg-red-600 p-2 text-white hover:bg-red-500"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-zinc-800 p-2 text-zinc-300 hover:bg-zinc-700"
            aria-label="Reset"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bar travel visualization */}
      <div className="mt-4 grid grid-cols-[80px_1fr_80px] items-end gap-3">
        <div className="text-right text-[10px] uppercase tracking-wide text-zinc-500">Top</div>
        <div className="relative h-32 overflow-hidden rounded-lg bg-zinc-900/70 ring-1 ring-zinc-800">
          {/* Gradient track */}
          <div className="absolute inset-0 bg-gradient-to-b from-red-950/30 via-transparent to-emerald-950/30" />
          {/* Bar */}
          <div
            className="absolute left-1/2 h-3 w-32 -translate-x-1/2 rounded-full shadow-lg"
            style={{
              top: `${barFraction * 80}%`,
              background: `linear-gradient(90deg, ${phaseColor}aa, ${phaseColor})`,
              boxShadow: `0 0 24px ${phaseColor}`,
              transition: "top 60ms linear",
            }}
          />
          {/* Phase label */}
          <div className="absolute bottom-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            {phaseLabel}
          </div>
        </div>
        <div className="text-left text-[10px] uppercase tracking-wide text-zinc-500">Bottom</div>
      </div>

      {/* Phase progress strip */}
      <div className="mt-3 flex gap-1">
        {phases.map((p, i) => (
          <div
            key={i}
            className={`relative h-1.5 flex-1 overflow-hidden rounded-full ${
              i < phaseIndex ? "bg-emerald-600" : i === phaseIndex ? "bg-zinc-700" : "bg-zinc-900"
            }`}
            title={`${p.label} · ${p.count} reps @ ${p.tempo}`}
          >
            {i === phaseIndex && phaseDuration > 0 && (
              <div
                className="absolute inset-y-0 left-0 bg-red-500"
                style={{ width: `${Math.min(100, (elapsed / phaseDuration) * 100)}%` }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 text-xs text-zinc-500">
        Tempo {currentPhase?.tempo ?? "—"} · 1 rep ≈ {repDur.toFixed(1)}s · @ {Math.round((currentPhase?.intensity_factor ?? 0) * 100)}% load
        {currentPhase?.rest_after_s ? ` · rest ${currentPhase.rest_after_s}s` : ""}
      </div>
    </div>
  );
}
