"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type GlassVariant = "bar" | "sheet" | "pill" | "fab" | "panel";

const variantClass: Record<GlassVariant, string> = {
  bar: "glass-bar",
  sheet: "glass-sheet rounded-t-3xl",
  pill: "glass-light rounded-2xl",
  fab: "glass-light rounded-full shadow-lg",
  panel: "glass rounded-xl",
};

export function GlassPanel({
  variant = "panel",
  className,
  children,
  ...props
}: {
  variant?: GlassVariant;
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(variantClass[variant], className)} {...props}>
      {children}
    </div>
  );
}
