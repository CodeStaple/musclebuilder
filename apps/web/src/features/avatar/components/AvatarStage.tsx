"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/core/store";
import { MuscleEventsPanel } from "./MuscleEventsPanel";
import { MuscleListA11y } from "./MuscleListA11y";
import { HudOverlay } from "./HudOverlay";
import { ArenaLoadingOverlay } from "./ArenaLoadingOverlay";

const AnatomyArena = dynamic(() => import("./AnatomyArena").then((m) => m.AnatomyArena), {
  ssr: false,
  loading: () => <ArenaLoadingOverlay />,
});

const WorkoutScene = dynamic(() => import("./WorkoutScene").then((m) => m.WorkoutScene), {
  ssr: false,
  loading: () => <ArenaLoadingOverlay label="Loading workout avatar…" />,
});

export function AvatarStage({
  fullBleed = false,
  showcase = false,
}: {
  fullBleed?: boolean;
  showcase?: boolean;
}) {
  const mode = useAppStore((s) => s.avatarMode);
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const anatomySceneLoading = useAppStore((s) => s.anatomySceneLoading);

  return (
    <div
      className={cn(
        "relative h-full w-full overflow-hidden bg-background",
        !fullBleed && "flex min-h-0 flex-col rounded-2xl border border-border shadow-xl ring-1 ring-red-950/30",
        !fullBleed && "h-[min(75vh,680px)]",
      )}
    >
      <div className="absolute inset-0 min-h-0">
        <div className="arena-vignette pointer-events-none absolute inset-0 z-[1]" />
        {mode === "anatomy" ? (
          <>
            <AnatomyArena showcase={showcase} />
            {anatomySceneLoading && <ArenaLoadingOverlay />}
            <HudOverlay />
          </>
        ) : (
          <WorkoutScene />
        )}
      </div>
      <MuscleListA11y />
      {selectedMuscle && mode === "workout" && <MuscleEventsPanel muscle={selectedMuscle} />}
    </div>
  );
}
