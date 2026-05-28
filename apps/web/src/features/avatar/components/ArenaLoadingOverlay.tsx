"use client";

import { motion } from "framer-motion";

export function ArenaLoadingOverlay({ label = "Loading anatomy…" }: { label?: string }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm">
      <motion.div
        animate={{ opacity: [0.4, 1, 0.4], scale: [0.98, 1, 0.98] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="mb-4 h-24 w-16 rounded-full bg-gradient-to-b from-red-900/40 to-zinc-900 ring-1 ring-red-900/30"
      />
      <p className="text-sm text-zinc-400">{label}</p>
    </div>
  );
}
