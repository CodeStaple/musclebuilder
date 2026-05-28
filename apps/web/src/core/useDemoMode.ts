"use client";

import { getToken } from "./api-client";

export function useDemoMode() {
  return typeof window !== "undefined" && !getToken();
}
