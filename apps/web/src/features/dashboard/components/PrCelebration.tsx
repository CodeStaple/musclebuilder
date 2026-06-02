"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Trophy } from "lucide-react";

export type PrInfo = {
  exercise_id: string;
  weight_kg: number;
  reps: number;
  e1rm: number;
  previous_e1rm: number | null;
};

const CONFETTI = Array.from({ length: 28 });
const COLORS = ["#f87171", "#fbbf24", "#34d399", "#22d3ee", "#a78bfa", "#f472b6"];

export function PrCelebration({ pr, onDone }: { pr: PrInfo | null; onDone: () => void }) {
  return (
    <AnimatePresence>
      {pr && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onAnimationComplete={() => setTimeout(onDone, 2200)}
        >
          {/* confetti burst */}
          {CONFETTI.map((_, i) => {
            const angle = (i / CONFETTI.length) * Math.PI * 2;
            const dist = 140 + (i % 5) * 26;
            return (
              <motion.span
                key={i}
                className="absolute h-2 w-2 rounded-sm"
                style={{ backgroundColor: COLORS[i % COLORS.length] }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{
                  x: Math.cos(angle) * dist,
                  y: Math.sin(angle) * dist + 60,
                  opacity: 0,
                  rotate: 360,
                  scale: 0.4,
                }}
                transition={{ duration: 1.4, ease: "easeOut" }}
              />
            );
          })}
          <motion.div
            className="flex flex-col items-center gap-2 rounded-2xl border border-amber-500/40 bg-surface/90 px-8 py-6 shadow-2xl backdrop-blur"
            initial={{ scale: 0.6, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
          >
            <Trophy className="h-10 w-10 text-amber-400" />
            <p className="text-lg font-bold text-foreground">New PR!</p>
            <p className="font-mono text-sm text-amber-300">
              {pr.weight_kg}kg × {pr.reps} · e1RM {pr.e1rm}kg
            </p>
            {pr.previous_e1rm != null && (
              <p className="text-xs text-subtle">Previous best e1RM {pr.previous_e1rm}kg</p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
