"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AUTH_EVENT, getToken } from "./api-client";

const PUBLIC_ROUTES = new Set(["/login", "/signup", "/"]);

/**
 * Mounts a single global listener that redirects to /login when the user
 * loses auth (e.g. refresh token expired) — and shows a toast so they know
 * what just happened. Re-run on every route change so we always know the
 * current pathname.
 */
export function useAuthRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const lastNotified = useRef(false);

  useEffect(() => {
    const handler = () => {
      const token = getToken();
      if (token) {
        lastNotified.current = false;
        return;
      }
      if (PUBLIC_ROUTES.has(pathname)) return;
      if (lastNotified.current) return;
      lastNotified.current = true;
      toast.message("Session expired — please sign in again");
      router.push("/login");
    };
    window.addEventListener(AUTH_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(AUTH_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, [pathname, router]);
}
