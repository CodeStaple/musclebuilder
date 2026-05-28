"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/core/api-client";
import { QuickPickSheet, type QuickPickItem } from "@/components/QuickPickSheet";
import { useIsAuthed } from "@/core/useIsAuthed";
import {
  MUSCLE_GROUPS,
  POPULAR_EXERCISES,
  toDisplayExercise,
  type DisplayExercise,
  type RawExercise,
} from "../lib/exerciseDisplay";

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (exercise: DisplayExercise) => void;
  onAiMore?: () => void;
};

export function ExerciseQuickPickSheet({ open, onClose, onSelect, onAiMore }: Props) {
  const authed = useIsAuthed();

  const { data: catalog, isLoading } = useQuery({
    queryKey: ["exercises-catalog"],
    queryFn: () => api<RawExercise[]>("/exercises?limit=100"),
    enabled: open,
    staleTime: 5 * 60_000,
  });

  const { data: recents } = useQuery({
    queryKey: ["exercises-recents"],
    queryFn: () => api<RawExercise[]>("/exercises/recents"),
    enabled: open && authed,
    staleTime: 60_000,
  });

  const displayList = useMemo<DisplayExercise[]>(() => {
    const recentDisplay = (recents ?? []).map(toDisplayExercise);
    const catalogDisplay = (catalog ?? []).map(toDisplayExercise);
    const recentIds = new Set(recentDisplay.map((e) => e.id));
    const merged = [...recentDisplay, ...catalogDisplay.filter((e) => !recentIds.has(e.id))];
    if (merged.length === 0) return POPULAR_EXERCISES;
    return merged;
  }, [catalog, recents]);

  const items: QuickPickItem[] = displayList.map((e) => ({
    id: e.id,
    label: e.name,
    subtitle: `${e.muscles.slice(0, 2).join(" · ") || "—"} · ${e.equipment}`,
    badge: e.muscle_group,
  }));

  return (
    <QuickPickSheet
      open={open}
      onClose={onClose}
      title="Pick exercise"
      items={items}
      loading={isLoading}
      categories={MUSCLE_GROUPS}
      onSelect={(item) => {
        const ex = displayList.find((e) => e.id === item.id);
        if (ex) onSelect(ex);
      }}
      onAiMore={onAiMore}
      emptyMessage="No exercises match. Try clearing filters or search."
    />
  );
}
