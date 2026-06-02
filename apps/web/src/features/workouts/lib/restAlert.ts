"use client";

/** Audible + haptic cue when the rest timer elapses. No assets required —
 *  a short WebAudio chime plus a vibration on supported devices. */
export function fireRestAlert() {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    // Two short ascending beeps.
    [0, 0.18].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = i === 0 ? 660 : 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {
    /* audio not available */
  }
  if ("vibrate" in navigator) {
    navigator.vibrate?.([120, 60, 120]);
  }
}
