"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Nav } from "@/components/Nav";
import { MobileTabBar } from "@/components/MobileTabBar";
import { SetupBanner } from "@/components/SetupBanner";
import { OfflineBanner } from "@/components/OfflineBanner";
import { easeOutFast } from "@/components/motion";
import { cn } from "@/lib/utils";

const ARENA_ROUTES = ["/avatar"];

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isArena = ARENA_ROUTES.includes(pathname);

  return (
    <div className="flex h-[100dvh] min-h-0 bg-background text-foreground">
      {/* Desktop sidebar — icon rail on arena, full nav elsewhere */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border md:flex md:flex-col",
          isArena ? "w-14" : "w-56",
        )}
      >
        <div className={cn("flex items-center border-b border-border", isArena ? "justify-center p-3" : "p-4")}>
          <Link href="/" className="text-lg font-bold tracking-tight" title="MuscleBuilder">
            {isArena ? (
              <span className="text-red-500">M</span>
            ) : (
              <>
                <span className="text-red-500">Muscle</span>Builder
              </>
            )}
          </Link>
        </div>
        <Nav compact={isArena} />
      </aside>

      <main
        className={cn(
          "relative flex min-h-0 min-w-0 flex-1 flex-col",
          isArena ? "overflow-hidden" : "overflow-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0",
        )}
      >
        {!isArena && (
          <>
            <OfflineBanner />
            <SetupBanner />
          </>
        )}
        {isArena ? (
          <div className="flex h-full min-h-0 flex-1 flex-col">{children}</div>
        ) : (
          <motion.div
            key={pathname}
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={easeOutFast}
          >
            {children}
          </motion.div>
        )}
      </main>

      <MobileTabBar />
    </div>
  );
}
