"use client";

import { useEffect } from "react";
import { AvatarStage } from "@/features/avatar/components/AvatarStage";
import { ArenaLoadingOverlay } from "@/features/avatar/components/ArenaLoadingOverlay";
import { MuscleStatPanel } from "@/features/avatar/components/MuscleStatPanel";
import { preloadAnatomyAsset } from "@/features/avatar/components/AnatomyLoader";
import { useAppStore } from "@/core/store";

/** Public embed: same 3D anatomy arena as /avatar, demo heatmap, no app chrome. */
export default function EmbedArenaPage() {
  const anatomySceneLoading = useAppStore((s) => s.anatomySceneLoading);

  useEffect(() => {
    preloadAnatomyAsset();
  }, []);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-background">
      <AvatarStage fullBleed showcase />
      {anatomySceneLoading && <ArenaLoadingOverlay label="Loading 3D anatomy…" />}
      {/* Click a muscle -> progress metadata + AI coach next steps */}
      <MuscleStatPanel />
    </div>
  );
}
