"use client";

import { useUser } from "@auth0/nextjs-auth0";

/** True when an Auth0 session is present. */
export function useIsAuthed() {
  const { user } = useUser();
  return !!user;
}
