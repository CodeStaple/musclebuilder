"use client";

import { useCallback, useRef, useState } from "react";
import { apiForm } from "@/core/api-client";

type VoiceState = "idle" | "recording" | "transcribing";

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];

/** Mic constraints tuned to fight speaker -> mic feedback in hands-free mode. */
export const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
};

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

export interface UseVoiceInputOptions {
  /**
   * When provided, recording happens on this externally-owned stream and its
   * tracks are NOT stopped on cleanup (the owner manages its lifecycle). This
   * lets a parent keep one long-lived mic open for VAD / barge-in while still
   * recording clips through this hook. When omitted, the hook opens and closes
   * its own stream per recording (the standalone behavior).
   */
  getStream?: () => MediaStream | null;
}

/**
 * Records a short voice clip via MediaRecorder and sends it to the backend
 * Whisper endpoint for transcription. `start()` opens the mic; `stop()` resolves
 * with the transcribed text (empty string on failure or when AI is off).
 */
export function useVoiceInput(options: UseVoiceInputOptions = {}) {
  const { getStream } = options;
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const ownedStreamRef = useRef<MediaStream | null>(null);

  const supported =
    typeof navigator !== "undefined" && !!navigator.mediaDevices && typeof MediaRecorder !== "undefined";

  const cleanup = useCallback(() => {
    // Only stop tracks we opened ourselves; injected streams are owned elsewhere.
    ownedStreamRef.current?.getTracks().forEach((t) => t.stop());
    ownedStreamRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
  }, []);

  const start = useCallback(async () => {
    if (!supported) {
      setError("Voice input isn't supported on this device.");
      return;
    }
    setError(null);
    try {
      let stream = getStream?.() ?? null;
      if (!stream) {
        stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
        ownedStreamRef.current = stream;
      }
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start();
      recorderRef.current = recorder;
      setState("recording");
    } catch {
      setError("Microphone access was denied.");
      cleanup();
      setState("idle");
    }
  }, [supported, cleanup, getStream]);

  const stop = useCallback(async (): Promise<string> => {
    const recorder = recorderRef.current;
    if (!recorder) {
      cleanup();
      setState("idle");
      return "";
    }
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        resolve(new Blob(chunksRef.current, { type }));
      };
      recorder.stop();
    });
    cleanup();
    if (blob.size === 0) {
      setState("idle");
      return "";
    }
    setState("transcribing");
    try {
      const ext = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
      const fd = new FormData();
      fd.append("file", blob, `voice.${ext}`);
      const result = await apiForm<{ text: string }>("/chat/transcribe", fd);
      return result.text ?? "";
    } catch {
      setError("Couldn't transcribe audio. Try again.");
      return "";
    } finally {
      setState("idle");
    }
  }, [cleanup]);

  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.stop();
    }
    cleanup();
    setState("idle");
  }, [cleanup]);

  return { state, error, supported, start, stop, cancel };
}
