"use client";

import { useCallback, useRef } from "react";
import { useAppStore } from "@/core/store";

export function useSfx() {
  const audioEnabled = useAppStore((s) => s.audioEnabled);
  const ctxRef = useRef<AudioContext | null>(null);

  const ensureCtx = useCallback(() => {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    if (ctxRef.current.state === "suspended") {
      void ctxRef.current.resume();
    }
    return ctxRef.current;
  }, []);

  const playTone = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      duration: number,
      type: OscillatorType = "triangle",
      gain = 0.08,
    ) => {
      if (!audioEnabled) return;
      try {
        const ctx = ensureCtx();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), ctx.currentTime + duration);
        g.gain.setValueAtTime(gain, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        /* ignore audio failures */
      }
    },
    [audioEnabled, ensureCtx],
  );

  const click = useCallback(() => playTone(880, 440, 0.08, "triangle", 0.1), [playTone]);

  const hover = useCallback(() => playTone(520, 680, 0.04, "sine", 0.04), [playTone]);

  const levelUp = useCallback(() => {
    if (!audioEnabled) return;
    try {
      const ctx = ensureCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t = ctx.currentTime + i * 0.08;
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    } catch {
      /* ignore */
    }
  }, [audioEnabled, ensureCtx]);

  return { click, hover, levelUp };
}
