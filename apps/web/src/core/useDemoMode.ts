"use client";

import { useIsAuthed } from "./useIsAuthed";

/** Demo mode = browsing without an Auth0 session. */
export function useDemoMode() {
  return !useIsAuthed();
}
