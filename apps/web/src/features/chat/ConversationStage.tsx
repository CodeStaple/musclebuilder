"use client";

import { Loader2, Mic, MessageSquare, Square, Volume2, VolumeX, Zap } from "lucide-react";
import { useAppStore } from "@/core/store";
import { useVoiceConversation } from "@/core/useVoiceConversation";
import { CoachScene } from "@/features/coach/components/CoachScene";

export interface ConversationStageProps {
  sessionId: string | null;
  model: string;
  onUserMessage: (text: string) => void;
  onAssistantMessage: (text: string) => void;
  onExit: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  idle: "Tap the mic to talk",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
};

export function ConversationStage({ sessionId, model, onUserMessage, onAssistantMessage, onExit }: ConversationStageProps) {
  const audioEnabled = useAppStore((s) => s.audioEnabled);
  const setAudioEnabled = useAppStore((s) => s.setAudioEnabled);

  const convo = useVoiceConversation({
    sessionId,
    model,
    speakEnabled: audioEnabled,
    onUserText: onUserMessage,
    onAssistantText: onAssistantMessage,
  });

  const caption =
    convo.state === "listening"
      ? convo.userTranscript
      : convo.assistantTranscript || (convo.state === "idle" ? "" : "");

  const micActive = convo.state === "listening";
  const micBusy = convo.state === "thinking";

  return (
    <div className="relative flex-1 overflow-hidden">
      <CoachScene getViseme={convo.getCurrentViseme} getLevel={convo.getLevel} />

      {/* Top bar: mode toggle */}
      <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between p-3">
        <button
          type="button"
          onClick={() => convo.setMode(convo.mode === "ptt" ? "hands_free" : "ptt")}
          className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/60"
        >
          <Zap className={`h-3.5 w-3.5 ${convo.mode === "hands_free" ? "text-red-400" : "text-zinc-400"}`} />
          {convo.mode === "hands_free" ? "Hands-free" : "Push-to-talk"}
        </button>
      </div>

      {/* Bottom: caption + status + controls */}
      <div className="absolute bottom-0 left-0 right-0 z-10 flex flex-col items-center gap-3 bg-gradient-to-t from-black/70 to-transparent p-5 pt-12">
        {caption && (
          <p className="max-h-24 overflow-y-auto text-center text-sm text-white drop-shadow">{caption}</p>
        )}
        {convo.error && <p className="text-center text-xs text-red-400">{convo.error}</p>}
        <p className="text-xs uppercase tracking-wide text-zinc-300">{STATUS_LABEL[convo.state]}</p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setAudioEnabled(!audioEnabled)}
            className="rounded-full bg-black/40 p-3 text-white backdrop-blur hover:bg-black/60"
            aria-label={audioEnabled ? "Mute coach" : "Unmute coach"}
          >
            {audioEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => void convo.toggle()}
            disabled={!convo.supported}
            className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition disabled:opacity-50 ${
              micActive ? "animate-pulse bg-red-600" : micBusy ? "bg-zinc-700" : "bg-red-600 hover:bg-red-500"
            }`}
            aria-label={micActive ? "Stop and send" : "Start talking"}
          >
            {micBusy ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : micActive ? (
              <Square className="h-6 w-6" />
            ) : (
              <Mic className="h-7 w-7" />
            )}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="rounded-full bg-black/40 p-3 text-white backdrop-blur hover:bg-black/60"
            aria-label="Switch to text chat"
          >
            <MessageSquare className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
