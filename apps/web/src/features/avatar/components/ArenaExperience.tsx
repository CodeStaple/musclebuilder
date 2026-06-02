"use client";

import { useEffect, useState } from "react";
import { preloadAnatomyAsset } from "./AnatomyLoader";
import { ArenaShell } from "./ArenaShell";
import { ArenaCommandBar } from "./ArenaCommandBar";
import { InsightsRail } from "./InsightsRail";
import { AvatarStage } from "./AvatarStage";
import { MuscleStatPanel } from "./MuscleStatPanel";
import { ArenaMobileControls } from "./ArenaMobileControls";
import { ArenaInsightsDrawer } from "./ArenaInsightsDrawer";
import { useIsMobileArena } from "../hooks/useIsMobileArena";
import { useAppStore } from "@/core/store";
import type { MuscleId } from "../model/muscles";

export function ArenaExperience() {
  const mobile = useIsMobileArena();
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);

  useEffect(() => {
    preloadAnatomyAsset();
  }, []);

  // Deep-link: /avatar?muscle=<id> selects that muscle on arrival.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = new URLSearchParams(window.location.search).get("muscle");
    if (m) setSelectedMuscle(m as MuscleId);
  }, [setSelectedMuscle]);

  useEffect(() => {
    const lock = insightsOpen || layersOpen;
    document.body.style.overflow = lock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [insightsOpen, layersOpen]);

  return (
    <ArenaShell>
      <ArenaCommandBar />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Full-bleed canvas — fills entire body below command bar */}
        <div className="absolute inset-0 z-0">
          <AvatarStage fullBleed />
        </div>

        {!mobile && (
          <InsightsRail className="pointer-events-auto absolute bottom-0 left-0 top-0 z-20 hidden lg:flex" />
        )}

        {mobile && (
          <ArenaMobileControls
            insightsOpen={insightsOpen}
            onInsightsOpen={setInsightsOpen}
            layersOpen={layersOpen}
            onLayersOpen={setLayersOpen}
          />
        )}

        <MuscleStatPanel />
      </div>
      <ArenaInsightsDrawer open={insightsOpen} onClose={() => setInsightsOpen(false)} />
    </ArenaShell>
  );
}
