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

export function ArenaExperience() {
  const mobile = useIsMobileArena();
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);

  useEffect(() => {
    preloadAnatomyAsset();
  }, []);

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
