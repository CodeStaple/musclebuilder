"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { buildVideoEmbedUrl, getExerciseMedia } from "../lib/exerciseMedia";

type Props = {
  open: boolean;
  onClose: () => void;
  exerciseId: string;
  exerciseName: string;
  muscles?: string[];
  equipment?: string;
  cues?: string[];
};

export function ExerciseVideoSheet({ open, onClose, exerciseId, exerciseName, muscles, equipment, cues }: Props) {
  const media = getExerciseMedia(exerciseId);
  const embed = buildVideoEmbedUrl(exerciseId, exerciseName);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60"
            onClick={onClose}
            aria-label="Close"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[90dvh] w-full max-w-2xl rounded-t-2xl border border-zinc-800 bg-zinc-950 lg:bottom-4 lg:right-4 lg:left-auto lg:max-w-md lg:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-zinc-800 p-3">
              <div>
                <h2 className="text-base font-semibold text-white">{exerciseName}</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {muscles?.join(" · ")}
                  {equipment ? ` · ${equipment}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-zinc-400 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {embed.isSearch ? (
              <div className="space-y-3 p-4">
                <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900 p-6 text-center">
                  <p className="text-sm text-zinc-300">No curated video for this exercise yet.</p>
                  <a
                    href={embed.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-500"
                  >
                    Search on YouTube
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={embed.src}
                  title={`${exerciseName} demo video`}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            )}

            <div className="space-y-3 p-4">
              {!!cues?.length && (
                <div>
                  <p className="mb-1 text-xs uppercase tracking-wide text-zinc-500">Form cues</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {cues.map((c) => (
                      <li key={c} className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-200">
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                <span>{media?.source ? `Source: ${media.source}` : "Demo video"}</span>
                <a
                  href={embed.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-red-400 hover:underline"
                >
                  Open on YouTube
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
