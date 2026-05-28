"use client";

import { motion, AnimatePresence } from "framer-motion";
import { GlassPanel } from "@/components/GlassPanel";
import { InsightsContent } from "./InsightsRail";

export function ArenaInsightsDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            aria-label="Close insights"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-45 max-h-[60dvh] lg:hidden"
          >
            <GlassPanel variant="sheet" className="max-h-[60dvh] overflow-y-auto p-4 pb-6">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
              <InsightsContent />
            </GlassPanel>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
