"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Auth0Provider } from "@auth0/nextjs-auth0";
import { MotionConfig } from "framer-motion";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { AppLayout } from "@/components/AppLayout";
import { AiSideTray } from "@/features/chat/AiSideTray";
import { ExerciseDemoHost } from "@/features/workouts/components/ExerciseDemoHost";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import { useAuthRedirect } from "@/core/useAuthRedirect";
import { UnauthorizedError } from "@/core/api-client";

function AuthBoundary({ children }: { children: React.ReactNode }) {
  useAuthRedirect();
  return <>{children}</>;
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme === "light" ? "light" : "dark"} position="bottom-left" />;
}

function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isEmbed = pathname?.startsWith("/embed");

  if (isEmbed) return <>{children}</>;

  return (
    <AuthBoundary>
      <AppLayout>{children}</AppLayout>
      <AiSideTray />
      <ExerciseDemoHost />
    </AuthBoundary>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              if (error instanceof UnauthorizedError) return false;
              return failureCount < 2;
            },
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <Auth0Provider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <MotionConfig reducedMotion="user">
            <AppShell>{children}</AppShell>
            <ServiceWorkerRegistrar />
            <ThemedToaster />
          </MotionConfig>
        </ThemeProvider>
      </QueryClientProvider>
    </Auth0Provider>
  );
}
