import type { QueryClient } from "@tanstack/react-query";

/**
 * Refresh every surface a logged set can affect. React Query matches query keys
 * by prefix, so `["heatmap"]` covers `["heatmap", mode, …]`, etc. Use this from
 * the workout logger and the AI coach's log_set path so the dashboard, heatmap,
 * PRs, volume, streak and suggestion all stay live after a set is recorded.
 */
export function invalidateAfterSet(qc: QueryClient, sessionId?: string | null) {
  const keys: unknown[][] = [
    ["heatmap"],
    ["analytics", "prs"],
    ["analytics", "volume"],
    ["analytics", "e1rm"],
    ["me", "streak"],
    ["workouts"],
    ["schedule", "suggest-day"],
    ["last-set"],
  ];
  if (sessionId) keys.push(["workout", sessionId, "sets"]);
  for (const queryKey of keys) qc.invalidateQueries({ queryKey });
}

/** Readiness depends on check-ins + health samples, and it stretches heatmap tau. */
export function invalidateAfterReadiness(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ["readiness"] });
  qc.invalidateQueries({ queryKey: ["heatmap"] });
}
