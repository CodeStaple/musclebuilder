"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Calendar,
  Dumbbell,
  MoreHorizontal,
  Apple,
  BookOpen,
  Heart,
  Settings,
  TrendingUp,
} from "lucide-react";
import { GlassPanel } from "@/components/GlassPanel";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Arena", icon: Activity },
  { href: "/schedule", label: "Plan", icon: Calendar },
  { href: "/workouts", label: "Train", icon: Dumbbell },
] as const;

const MORE_LINKS = [
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/health", label: "Health", icon: Heart },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          aria-label="Close menu"
          onClick={() => setMoreOpen(false)}
        />
      )}
      {moreOpen && (
        <GlassPanel
          variant="sheet"
          className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 p-4 lg:hidden"
        >
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">More</p>
          <div className="grid grid-cols-3 gap-2">
            {MORE_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                className="flex flex-col items-center gap-1 rounded-xl bg-zinc-900/60 px-2 py-3 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            ))}
          </div>
        </GlassPanel>
      )}

      <GlassPanel
        variant="bar"
        className="safe-bottom fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around px-1 pt-1 lg:hidden"
      >
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-transform",
                active ? "scale-105 text-red-400" : "text-zinc-500",
              )}
            >
              <Icon className={cn("h-5 w-5", active && "text-red-500")} />
              {label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
            moreOpen ? "scale-105 text-red-400" : "text-zinc-500",
          )}
          aria-expanded={moreOpen}
        >
          <MoreHorizontal className="h-5 w-5" />
          More
        </button>
      </GlassPanel>
    </>
  );
}
