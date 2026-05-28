"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { AiSideTray } from "@/features/chat/AiSideTray";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
        <AppLayout>{children}</AppLayout>
        <AiSideTray />
        <Toaster theme="dark" position="bottom-left" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
