"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const ORDER = ["light", "dark", "system"] as const;
type ThemeChoice = (typeof ORDER)[number];

const ICONS: Record<ThemeChoice, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

const LABELS: Record<ThemeChoice, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export function ThemeToggle({
  variant = "icon",
  className,
}: {
  variant?: "icon" | "full";
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);

  const current: ThemeChoice = isMounted && ORDER.includes(theme as ThemeChoice) ? (theme as ThemeChoice) : "system";
  const Icon = ICONS[current];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      title={`Theme: ${LABELS[current]} (tap for ${LABELS[next]})`}
      aria-label={`Switch theme, currently ${LABELS[current]}`}
      className={cn(
        "flex items-center rounded-lg text-sm text-muted transition-colors hover:bg-surface-2 hover:text-foreground",
        variant === "full" ? "w-full gap-2 px-3 py-2" : "justify-center p-2.5",
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" suppressHydrationWarning />
      {variant === "full" && <span suppressHydrationWarning>{LABELS[current]}</span>}
    </button>
  );
}
