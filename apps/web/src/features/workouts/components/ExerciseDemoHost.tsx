"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { useAppStore } from "@/core/store";
import { ExerciseVideoSheet } from "./ExerciseVideoSheet";
import { toDisplayExercise, type RawExercise } from "../lib/exerciseDisplay";

/**
 * A single global exercise-demo surface. Any screen can call `openDemo(id)` from
 * the store to show the same sheet; the URL stays in sync (`?demo=`) for sharable
 * links without pulling in the Next router hooks (avoids a Suspense boundary).
 */
export function ExerciseDemoHost() {
  const demoExerciseId = useAppStore((s) => s.demoExerciseId);
  const openDemo = useAppStore((s) => s.openDemo);
  const closeDemo = useAppStore((s) => s.closeDemo);

  // Open from a ?demo= deep link on first load.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("demo");
    if (id) openDemo(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reflect the open demo in the URL (shareable) without a full navigation.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (demoExerciseId) url.searchParams.set("demo", demoExerciseId);
    else url.searchParams.delete("demo");
    window.history.replaceState(null, "", url.toString());
  }, [demoExerciseId]);

  const { data } = useQuery({
    queryKey: ["exercise", demoExerciseId],
    queryFn: () => api<RawExercise>(`/exercises/${encodeURIComponent(demoExerciseId!)}`),
    enabled: !!demoExerciseId,
    staleTime: 300_000,
    retry: false,
  });

  const disp = data ? toDisplayExercise(data) : null;

  return (
    <ExerciseVideoSheet
      open={!!demoExerciseId}
      onClose={closeDemo}
      exerciseId={demoExerciseId ?? ""}
      exerciseName={disp?.name ?? "Exercise"}
      muscles={disp?.muscles}
      equipment={disp?.equipment}
      cues={disp?.cues}
    />
  );
}
