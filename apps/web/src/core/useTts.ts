"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/core/api-client";

export type VisemeCue = { start: number; end: number; viseme: string };

type TtsResponse = { audio_b64: string; format: string; cues: Array<{ s: number; e: number; v: string }> } | undefined;

type PlayItem =
  | { kind: "audio"; buffer: AudioBuffer; cues: VisemeCue[] }
  | { kind: "speech"; text: string };

function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Plays the coach's spoken replies and exposes a lip-sync signal. Sentences are
 * fetched concurrently for low latency but played back STRICTLY in call order
 * via a sequence-buffered queue. While a chunk plays, `getCurrentViseme()`
 * returns the active viseme from its forced-alignment cue track and `getLevel()`
 * returns the live RMS amplitude (used as a fallback when cues are absent).
 */
export function useTts() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Ordered-playback bookkeeping.
  const nextSeqRef = useRef(0); // assigned when speak() is called
  const playHeadRef = useRef(0); // next seq allowed to enter the play queue
  const pendingRef = useRef<Map<number, PlayItem | null>>(new Map());
  const queueRef = useRef<PlayItem[]>([]);
  const playingRef = useRef(false);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const synthSpeakingRef = useRef(false);

  // Active chunk's viseme clock.
  const activeCuesRef = useRef<VisemeCue[]>([]);
  const chunkStartRef = useRef(0);

  const ensureReady = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!ctxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    }
    // Autoplay policy: resume must happen inside a user gesture.
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const playNext = useCallback(() => {
    const item = queueRef.current.shift();
    if (!item) {
      playingRef.current = false;
      synthSpeakingRef.current = false;
      activeCuesRef.current = [];
      setIsSpeaking(false);
      return;
    }
    playingRef.current = true;
    setIsSpeaking(true);

    // Browser speech-synthesis fallback (used when Groq TTS is unavailable).
    if (item.kind === "speech") {
      const synth = window.speechSynthesis;
      if (!synth) {
        playNext();
        return;
      }
      activeCuesRef.current = [];
      synthSpeakingRef.current = true;
      const u = new SpeechSynthesisUtterance(item.text);
      u.rate = 1.0;
      u.pitch = 1.0;
      const done = () => {
        synthSpeakingRef.current = false;
        if (utterRef.current === u) utterRef.current = null;
        playNext();
      };
      u.onend = done;
      u.onerror = done;
      utterRef.current = u;
      synth.speak(u);
      return;
    }

    const ctx = ctxRef.current;
    const gain = gainRef.current;
    if (!ctx || !gain) {
      playNext();
      return;
    }
    synthSpeakingRef.current = false;
    const source = ctx.createBufferSource();
    source.buffer = item.buffer;
    source.connect(gain);
    activeCuesRef.current = item.cues;
    chunkStartRef.current = ctx.currentTime;
    source.onended = () => {
      if (sourceRef.current === source) sourceRef.current = null;
      playNext();
    };
    sourceRef.current = source;
    source.start();
  }, []);

  // Move resolved items into the play queue in strict sequence order.
  const flushPending = useCallback(() => {
    const pending = pendingRef.current;
    while (pending.has(playHeadRef.current)) {
      const item = pending.get(playHeadRef.current)!;
      pending.delete(playHeadRef.current);
      playHeadRef.current += 1;
      if (item) queueRef.current.push(item);
    }
    if (!playingRef.current && queueRef.current.length > 0) playNext();
  }, [playNext]);

  const speak = useCallback(
    (text: string, voice?: string) => {
      const trimmed = text.trim();
      const ctx = ensureReady();
      const seq = nextSeqRef.current++;
      if (!ctx || !trimmed) {
        pendingRef.current.set(seq, null);
        flushPending();
        return;
      }
      // Fallback to browser speech when Groq returns no audio (e.g. PlayAI TTS
      // not enabled on the account) so the coach always speaks.
      const speechItem: PlayItem | null = speechSupported() ? { kind: "speech", text: trimmed } : null;
      void (async () => {
        try {
          const res = await api<TtsResponse>("/chat/tts", {
            method: "POST",
            body: JSON.stringify({ text: trimmed, voice }),
          });
          if (!res || !res.audio_b64) {
            pendingRef.current.set(seq, speechItem);
          } else {
            const buffer = await ctx.decodeAudioData(base64ToArrayBuffer(res.audio_b64));
            const cues = (res.cues ?? []).map((c) => ({ start: c.s, end: c.e, viseme: c.v }));
            pendingRef.current.set(seq, { kind: "audio", buffer, cues });
          }
        } catch {
          pendingRef.current.set(seq, speechItem);
        } finally {
          flushPending();
        }
      })();
    },
    [ensureReady, flushPending],
  );

  const stop = useCallback(() => {
    // Barge-in / interrupt: drop everything queued and pending.
    queueRef.current = [];
    pendingRef.current.clear();
    playHeadRef.current = nextSeqRef.current; // discard in-flight fetches
    activeCuesRef.current = [];
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try {
        sourceRef.current.stop();
      } catch {
        /* already stopped */
      }
      sourceRef.current = null;
    }
    if (synthSpeakingRef.current && typeof window !== "undefined") {
      if (utterRef.current) utterRef.current.onend = null;
      window.speechSynthesis?.cancel();
      utterRef.current = null;
    }
    synthSpeakingRef.current = false;
    playingRef.current = false;
    setIsSpeaking(false);
  }, []);

  const getCurrentViseme = useCallback((): string => {
    if (!playingRef.current) return "sil";
    // Browser-speech fallback has no cue track; hold an open vowel and let the
    // amplitude oscillation from getLevel drive the mouth opening.
    if (synthSpeakingRef.current) return "aa";
    const ctx = ctxRef.current;
    if (!ctx) return "sil";
    const t = ctx.currentTime - chunkStartRef.current;
    const cues = activeCuesRef.current;
    for (let i = 0; i < cues.length; i++) {
      if (t >= cues[i].start && t < cues[i].end) return cues[i].viseme;
    }
    return "sil";
  }, []);

  const getBusy = useCallback((): boolean => {
    return (
      playingRef.current ||
      queueRef.current.length > 0 ||
      playHeadRef.current < nextSeqRef.current
    );
  }, []);

  const getLevel = useCallback((): number => {
    if (!playingRef.current) return 0;
    // Synthesized speech has no analyser node; fake a natural talking cadence.
    if (synthSpeakingRef.current) {
      const t = performance.now();
      return 0.35 + 0.32 * Math.abs(Math.sin(t / 90)) + 0.15 * Math.abs(Math.sin(t / 37));
    }
    const analyser = analyserRef.current;
    const data = freqDataRef.current;
    if (!analyser || !data) return 0;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / data.length) * 3);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      void ctxRef.current?.close();
      ctxRef.current = null;
    };
  }, [stop]);

  return { isSpeaking, ensureReady, speak, stop, getCurrentViseme, getLevel, getBusy };
}
