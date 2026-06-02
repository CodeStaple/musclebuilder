"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function ArenaShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-1 flex-col overflow-hidden overscroll-none bg-background",
        className,
      )}
    >
      {children}
    </div>
  );
}
