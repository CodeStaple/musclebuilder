"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { AiSideTray } from "@/features/chat/AiSideTray";
import { useAuthRedirect } from "@/core/useAuthRedirect";
import { UnauthorizedError } from "@/core/api-client";

function AuthBoundary({ children }: { children: React.ReactNode }) {
  useAuthRedirect();
  return <>{children}</>;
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
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
        <AuthBoundary>
          <AppLayout>{children}</AppLayout>
          <AiSideTray />
        </AuthBoundary>
        <Toaster theme="dark" position="bottom-left" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
