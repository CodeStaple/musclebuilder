"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Apple,
  BookOpen,
  Box,
  Calendar,
  Dumbbell,
  Heart,
  MoreHorizontal,
  Settings,
  TrendingUp,
} from "lucide-react";
import { GlassPanel } from "@/components/GlassPanel";
import { springSnappy } from "@/components/motion";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Today", icon: Activity },
  { href: "/schedule", label: "Plan", icon: Calendar },
  { href: "/workouts", label: "Train", icon: Dumbbell },
] as const;

const MORE_LINKS = [
  { href: "/avatar", label: "3D Arena", icon: Box },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/equipment", label: "Equipment", icon: Dumbbell },
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/health", label: "Health", icon: Heart },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <motion.button
            type="button"
            className="fixed inset-0 z-40 bg-overlay lg:hidden"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 lg:hidden"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={springSnappy}
          >
            <GlassPanel variant="sheet" className="p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle">More</p>
              <div className="grid grid-cols-3 gap-2">
                {MORE_LINKS.map(({ href, label, icon: Icon }, index) => (
                  <motion.div
                    key={href}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * index, duration: 0.2 }}
                  >
                    <Link
                      href={href}
                      onClick={() => setMoreOpen(false)}
                      className="flex flex-col items-center gap-1 rounded-xl bg-surface/60 px-2 py-3 text-xs text-muted transition-colors hover:bg-surface-2"
                    >
                      <Icon className="h-5 w-5" />
                      {label}
                    </Link>
                  </motion.div>
                ))}
              </div>
              <div className="mt-2 border-t border-border pt-2">
                <ThemeToggle variant="full" />
              </div>
            </GlassPanel>
          </motion.div>
        )}
      </AnimatePresence>

      <GlassPanel
        variant="bar"
        className="safe-bottom fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around px-1 pt-1 lg:hidden"
      >
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return (
            <motion.div key={href} className="relative flex-1" whileTap={{ scale: 0.9 }}>
              <Link
                href={href}
                className={cn(
                  "relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                  active ? "text-red-400" : "text-subtle",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobileTabIndicator"
                    className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-red-500"
                    transition={springSnappy}
                  />
                )}
                <Icon className={cn("h-5 w-5", active && "text-red-500")} />
                {label}
              </Link>
            </motion.div>
          );
        })}
        <motion.button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
            moreOpen ? "text-red-400" : "text-subtle",
          )}
          whileTap={{ scale: 0.9 }}
          aria-expanded={moreOpen}
        >
          <motion.span animate={{ rotate: moreOpen ? 90 : 0 }} transition={springSnappy}>
            <MoreHorizontal className="h-5 w-5" />
          </motion.span>
          More
        </motion.button>
      </GlassPanel>
    </>
  );
}
