"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MIC_CONSTRAINTS, useVoiceInput } from "@/core/useVoiceInput";
import { useChatStream } from "@/core/useChatStream";
import { useTts } from "@/core/useTts";

export type ConversationState = "idle" | "listening" | "thinking" | "speaking";
export type ConversationMode = "ptt" | "hands_free";

// VAD thresholds (normalized RMS 0..1). Barge-in uses a higher bar than normal
// speech onset so the coach's own voice (after echo cancellation) is unlikely
// to re-trigger listening while it speaks.
const SPEECH_RMS = 0.05;
const SILENCE_HANGOVER_MS = 900;
const BARGE_RMS = 0.14;
const BARGE_SUSTAIN_MS = 240;

export interface UseVoiceConversationOptions {
  sessionId: string | null;
  model: string;
  speakEnabled: boolean;
  onUserText?: (text: string) => void;
  onAssistantText?: (full: string) => void;
}

/** Pull complete sentences from `text` starting at `from`; returns the new
 * consumed offset so callers don't re-speak the same words. */
function takeSentences(text: string, from: number): { sentences: string[]; consumed: number } {
  const slice = text.slice(from);
  const re = /[^.!?\n]*[.!?\n]+/g;
  const sentences: string[] = [];
  let consumed = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(slice))) {
    const s = m[0].trim();
    if (s) sentences.push(s);
    consumed = re.lastIndex;
  }
  return { sentences, consumed: from + consumed };
}

/**
 * Orchestrates the full voice-to-voice loop: mic capture (STT) -> chat stream
 * (LLM) -> per-sentence TTS with true-viseme lip-sync. Owns a single long-lived
 * mic stream so VAD and barge-in can run continuously. Supports push-to-talk and
 * hands-free continuous modes.
 */
export function useVoiceConversation(options: UseVoiceConversationOptions) {
  const { sessionId, model, speakEnabled, onUserText, onAssistantText } = options;

  const [state, setStateRaw] = useState<ConversationState>("idle");
  const [mode, setMode] = useState<ConversationMode>("ptt");
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userTranscript, setUserTranscript] = useState("");
  const [assistantTranscript, setAssistantTranscript] = useState("");

  const phaseRef = useRef<ConversationState>("idle");
  const setState = useCallback((s: ConversationState) => {
    phaseRef.current = s;
    setStateRaw(s);
  }, []);

  const sharedStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef(0);
  const silenceAccumRef = useRef(0);
  const hasSpokenRef = useRef(false);
  const bargeAccumRef = useRef(0);
  const streamDoneRef = useRef(true);
  const spokenUptoRef = useRef(0);
  const processingRef = useRef(false);
  const recordingRef = useRef(false);
  const modeRef = useRef<ConversationMode>("ptt");
  const speakEnabledRef = useRef(speakEnabled);
  const activeRef = useRef(false);
  // Holds the latest frame logic so the rAF loop never runs stale closures.
  const frameRef = useRef<(ts: number) => void>(() => {});

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    speakEnabledRef.current = speakEnabled;
  }, [speakEnabled]);

  const voiceInput = useVoiceInput({ getStream: () => sharedStreamRef.current });
  const chat = useChatStream();
  const tts = useTts();

  const supported =
    typeof navigator !== "undefined" && !!navigator.mediaDevices && typeof MediaRecorder !== "undefined";

  const micRms = useCallback((): number => {
    const analyser = micAnalyserRef.current;
    const data = micDataRef.current;
    if (!analyser || !data) return 0;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  }, []);

  const startListening = useCallback(() => {
    if (!activeRef.current) return;
    silenceAccumRef.current = 0;
    hasSpokenRef.current = false;
    recordingRef.current = true;
    setState("listening");
    void voiceInput.start();
  }, [setState, voiceInput]);

  const handleUserText = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        if (modeRef.current === "hands_free" && activeRef.current) startListening();
        else setState("idle");
        return;
      }
      setUserTranscript(trimmed);
      onUserText?.(trimmed);
      setState("thinking");
      streamDoneRef.current = false;
      spokenUptoRef.current = 0;
      setAssistantTranscript("");

      const speakSentence = (s: string) => {
        if (speakEnabledRef.current) tts.speak(s, undefined);
      };

      try {
        const final = await chat.run(
          { message: trimmed, session_id: sessionId, model },
          {
            onContent: (full) => {
              setAssistantTranscript(full);
              const { sentences, consumed } = takeSentences(full, spokenUptoRef.current);
              spokenUptoRef.current = consumed;
              sentences.forEach(speakSentence);
            },
          },
        );
        onAssistantText?.(final);
        const rest = final.slice(spokenUptoRef.current).trim();
        if (rest) speakSentence(rest);
      } catch {
        setError("The coach couldn't respond. Try again.");
      } finally {
        streamDoneRef.current = true;
        // The rAF loop transitions thinking -> speaking -> (listening|idle)
        // once TTS playback fully drains.
        if (!tts.getBusy()) {
          if (modeRef.current === "hands_free" && activeRef.current) startListening();
          else setState("idle");
        }
      }
    },
    [chat, model, sessionId, onUserText, onAssistantText, setState, startListening, tts],
  );

  const finishRecordingAndProcess = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    recordingRef.current = false;
    setState("thinking");
    try {
      const text = await voiceInput.stop();
      await handleUserText(text);
    } finally {
      processingRef.current = false;
    }
  }, [handleUserText, setState, voiceInput]);

  const interrupt = useCallback(() => {
    tts.stop();
    bargeAccumRef.current = 0;
    startListening();
  }, [tts, startListening]);

  // Single rAF loop: VAD, barge-in, and turn-completion detection. The loop is
  // scheduled once and always invokes the freshest closure via `frameRef`, so
  // changing props (sessionId/model/mode) never leave it running stale logic.
  frameRef.current = (ts: number) => {
    if (!activeRef.current) return;
    const dt = lastTsRef.current ? ts - lastTsRef.current : 16;
    lastTsRef.current = ts;
    const rms = micRms();
    const phase = phaseRef.current;
    const busy = tts.getBusy();

    // Barge-in: user speaks over the coach (hands-free only).
    if (modeRef.current === "hands_free" && busy && rms > BARGE_RMS) {
      bargeAccumRef.current += dt;
      if (bargeAccumRef.current > BARGE_SUSTAIN_MS) interrupt();
    } else if (!busy) {
      bargeAccumRef.current = 0;
    }

    // Hands-free end-of-utterance via silence detection.
    if (phase === "listening" && modeRef.current === "hands_free" && recordingRef.current) {
      if (rms > SPEECH_RMS) {
        hasSpokenRef.current = true;
        silenceAccumRef.current = 0;
      } else if (hasSpokenRef.current) {
        silenceAccumRef.current += dt;
        if (silenceAccumRef.current > SILENCE_HANGOVER_MS) {
          void finishRecordingAndProcess();
        }
      }
    }

    // Turn completion: stream finished and all audio drained.
    if (phase === "thinking" && busy) {
      setState("speaking");
    } else if (phase === "speaking" && streamDoneRef.current && !busy) {
      if (modeRef.current === "hands_free" && activeRef.current) startListening();
      else setState("idle");
    }

    rafRef.current = requestAnimationFrame((t) => frameRef.current(t));
  };

  const enable = useCallback(async (): Promise<boolean> => {
    if (activeRef.current) return true;
    if (!supported) {
      setError("Voice conversation isn't supported on this device.");
      return false;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
      sharedStreamRef.current = stream;
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      micCtxRef.current = ctx;
      micAnalyserRef.current = analyser;
      micDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      tts.ensureReady();
      activeRef.current = true;
      setActive(true);
      lastTsRef.current = 0;
      rafRef.current = requestAnimationFrame((t) => frameRef.current(t));
      return true;
    } catch {
      setError("Microphone access was denied.");
      return false;
    }
  }, [supported, tts]);

  const disable = useCallback(() => {
    activeRef.current = false;
    recordingRef.current = false;
    setActive(false);
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    voiceInput.cancel();
    tts.stop();
    sharedStreamRef.current?.getTracks().forEach((t) => t.stop());
    sharedStreamRef.current = null;
    void micCtxRef.current?.close();
    micCtxRef.current = null;
    micAnalyserRef.current = null;
    setState("idle");
  }, [voiceInput, tts, setState]);

  // The mic button. In PTT it tap-toggles recording; in hands-free it
  // starts/stops the continuous loop. Mid-reply taps interrupt the coach.
  const toggle = useCallback(async () => {
    tts.ensureReady();
    if (!activeRef.current) {
      const ok = await enable();
      if (!ok) return;
    }
    const phase = phaseRef.current;
    if (phase === "speaking" || phase === "thinking") {
      interrupt();
      return;
    }
    if (modeRef.current === "ptt") {
      if (phase === "listening") void finishRecordingAndProcess();
      else startListening();
    } else {
      if (phase === "listening") {
        recordingRef.current = false;
        voiceInput.cancel();
        setState("idle");
      } else {
        startListening();
      }
    }
  }, [tts, enable, interrupt, finishRecordingAndProcess, startListening, voiceInput, setState]);

  useEffect(() => {
    return () => disable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    state,
    mode,
    setMode,
    active,
    error,
    supported,
    userTranscript,
    assistantTranscript,
    enable,
    disable,
    toggle,
    isSpeaking: tts.isSpeaking,
    getCurrentViseme: tts.getCurrentViseme,
    getLevel: tts.getLevel,
  };
}
