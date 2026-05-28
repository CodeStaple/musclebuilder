"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Sparkles, X } from "lucide-react";
import { GlassPanel } from "@/components/GlassPanel";
import { cn } from "@/lib/utils";

export type QuickPickItem = {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
};

type QuickPickSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  items: QuickPickItem[];
  categories?: { id: string; label: string }[];
  onSelect: (item: QuickPickItem) => void;
  onAiMore?: () => void;
  loading?: boolean;
  emptyMessage?: string;
};

export function QuickPickSheet({
  open,
  onClose,
  title,
  items,
  categories = [],
  onSelect,
  onAiMore,
  loading,
  emptyMessage = "Nothing here yet.",
}: QuickPickSheetProps) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = items;
    if (cat) list = list.filter((i) => i.badge === cat || i.id.includes(cat));
    if (q.trim()) {
      const ql = q.toLowerCase();
      list = list.filter((i) => i.label.toLowerCase().includes(ql) || i.id.includes(ql));
    }
    return list;
  }, [items, q, cat]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-40 bg-black/50" onClick={onClose} aria-label="Close" />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="fixed bottom-0 left-0 right-0 z-50 max-h-[75dvh] lg:max-w-lg lg:left-auto lg:right-4 lg:bottom-4 lg:rounded-2xl"
          >
            <GlassPanel variant="sheet" className="flex max-h-[75dvh] flex-col p-4 pb-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">{title}</h2>
                <button type="button" onClick={onClose} className="rounded-lg p-2 text-zinc-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search…"
                  className="w-full rounded-lg bg-zinc-900/80 py-2 pl-9 pr-3 text-sm text-white ring-1 ring-zinc-800"
                />
              </div>
              {categories.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCat(null)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs",
                      !cat ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400",
                    )}
                  >
                    All
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCat(c.id)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs capitalize",
                        cat === c.id ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400",
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto">
                {loading ? (
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-800" />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">{emptyMessage}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filtered.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelect(item);
                          onClose();
                        }}
                        className="rounded-xl bg-zinc-900/80 p-3 text-left ring-1 ring-zinc-800 hover:ring-red-800"
                      >
                        <p className="text-sm font-medium text-white">{item.label}</p>
                        {item.subtitle && <p className="text-xs text-zinc-500">{item.subtitle}</p>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {onAiMore && (
                <button
                  type="button"
                  onClick={onAiMore}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 py-2.5 text-xs text-zinc-400 hover:border-red-800 hover:text-red-300"
                >
                  <Sparkles className="h-4 w-4" />
                  More with AI
                </button>
              )}
            </GlassPanel>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
