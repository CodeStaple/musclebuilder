"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { useUser } from "@auth0/nextjs-auth0";
import { AUTH_EVENT } from "./api-client";

const PUBLIC_ROUTES = new Set(["/login", "/signup", "/"]);

function isPublicRoute(pathname: string) {
  return PUBLIC_ROUTES.has(pathname) || pathname.startsWith("/embed");
}

function loginUrl(pathname: string) {
  const returnTo = encodeURIComponent(pathname || "/");
  return `/auth/login?returnTo=${returnTo}`;
}

/**
 * Redirects to the Auth0 login when there is no session, or when the API
 * signals that our access token is no longer valid (mb:unauthorized).
 */
export function useAuthRedirect() {
  const { user, isLoading } = useUser();
  const pathname = usePathname();
  const lastNotified = useRef(false);

  // No session on a protected route → bounce to login immediately.
  useEffect(() => {
    if (isLoading) return;
    if (user) {
      lastNotified.current = false;
      return;
    }
    if (isPublicRoute(pathname)) return;
    window.location.assign(loginUrl(pathname));
  }, [user, isLoading, pathname]);

  // The API rejected our token mid-session (expired). Toast + redirect once.
  useEffect(() => {
    const handler = () => {
      if (isPublicRoute(pathname)) return;
      if (lastNotified.current) return;
      lastNotified.current = true;
      toast.message("Session expired — please sign in again");
      window.location.assign(loginUrl(pathname));
    };
    window.addEventListener(AUTH_EVENT, handler);
    return () => window.removeEventListener(AUTH_EVENT, handler);
  }, [pathname]);
}
