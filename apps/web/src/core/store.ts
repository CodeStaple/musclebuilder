import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MuscleId } from "@/features/avatar/model/muscles";

export interface FloatingDamage {
  id: string;
  muscle: MuscleId;
  value: number;
  screen?: { x: number; y: number };
}

export interface AiPrefill {
  prompt?: string;
  context?: Record<string, unknown>;
}

interface AppState {
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  /** True while the immersive 3D voice coach is on screen, so the heavy
   * dashboard arena Canvas can pause its render loop to free the GPU. */
  coachVoiceActive: boolean;
  setCoachVoiceActive: (v: boolean) => void;
  /** Cross-feature: open the AI coach with a seeded prompt + screen context. */
  aiPrefill: AiPrefill | null;
  setAiPrefill: (p: AiPrefill | null) => void;
  openCoachWith: (prompt?: string, context?: Record<string, unknown>) => void;
  /** Cross-feature: a single global exercise-demo surface addressable from anywhere. */
  demoExerciseId: string | null;
  openDemo: (id: string) => void;
  closeDemo: () => void;
  selectedMuscle: MuscleId | null;
  setSelectedMuscle: (m: MuscleId | null) => void;
  hoveredMuscle: MuscleId | null;
  setHoveredMuscle: (m: MuscleId | null) => void;
  heatmapMode: "current" | "predicted";
  setHeatmapMode: (m: "current" | "predicted") => void;
  avatarMode: "anatomy" | "workout";
  setAvatarMode: (m: "anatomy" | "workout") => void;
  /** Layer visibility (BioDigital-style) */
  showSkin: boolean;
  setShowSkin: (v: boolean) => void;
  showMuscle: boolean;
  setShowMuscle: (v: boolean) => void;
  showSkeleton: boolean;
  setShowSkeleton: (v: boolean) => void;
  skinOpacity: number;
  setSkinOpacity: (v: number) => void;
  /** Derived x-ray shortcut: muscles + skeleton, no skin */
  xrayEnabled: boolean;
  setXrayEnabled: (v: boolean) => void;
  toggleXrayLayers: () => void;
  palette: "viridis" | "ryb";
  setPalette: (p: "viridis" | "ryb") => void;
  audioEnabled: boolean;
  setAudioEnabled: (v: boolean) => void;
  autoRotate: boolean;
  setAutoRotate: (v: boolean) => void;
  selectedClipId: string;
  setSelectedClipId: (id: string) => void;
  /** True when real GLB anatomy loaded successfully */
  realisticMode: boolean;
  setRealisticMode: (v: boolean) => void;
  anatomySceneLoading: boolean;
  setAnatomySceneLoading: (v: boolean) => void;
  floatingDamage: FloatingDamage[];
  addFloatingDamage: (muscle: MuscleId, value: number, screen?: { x: number; y: number }) => void;
  removeFloatingDamage: (id: string) => void;
  restTimerSeconds: number;
  setRestTimerSeconds: (s: number) => void;
  restTimerRunning: boolean;
  setRestTimerRunning: (r: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      drawerOpen: false,
      setDrawerOpen: (open) => set({ drawerOpen: open }),
      coachVoiceActive: false,
      setCoachVoiceActive: (v) => set({ coachVoiceActive: v }),
      aiPrefill: null,
      setAiPrefill: (p) => set({ aiPrefill: p }),
      openCoachWith: (prompt, context) => set({ aiPrefill: { prompt, context }, drawerOpen: true }),
      demoExerciseId: null,
      openDemo: (id) => set({ demoExerciseId: id }),
      closeDemo: () => set({ demoExerciseId: null }),
      selectedMuscle: null,
      setSelectedMuscle: (m) => set({ selectedMuscle: m }),
      hoveredMuscle: null,
      setHoveredMuscle: (m) => set({ hoveredMuscle: m }),
      heatmapMode: "current",
      setHeatmapMode: (m) => set({ heatmapMode: m }),
      avatarMode: "anatomy",
      setAvatarMode: (m) => set({ avatarMode: m }),
      showSkin: true,
      setShowSkin: (v) => set({ showSkin: v, xrayEnabled: !v && get().showSkeleton }),
      showMuscle: true,
      setShowMuscle: (v) =>
        set({ showMuscle: v, xrayEnabled: !get().showSkin && get().showSkeleton && v }),
      showSkeleton: false,
      setShowSkeleton: (v) => set({ showSkeleton: v, xrayEnabled: v && !get().showSkin }),
      skinOpacity: 0.35,
      setSkinOpacity: (v) => set({ skinOpacity: v }),
      xrayEnabled: false,
      setXrayEnabled: (v) =>
        set(
          v
            ? { xrayEnabled: true, showSkin: false, showMuscle: true, showSkeleton: true }
            : { xrayEnabled: false, showSkin: true, showMuscle: true, showSkeleton: false },
        ),
      toggleXrayLayers: () => {
        const on = !get().xrayEnabled;
        set(
          on
            ? { xrayEnabled: true, showSkin: false, showMuscle: true, showSkeleton: true }
            : { xrayEnabled: false, showSkin: true, showMuscle: true, showSkeleton: false },
        );
      },
      palette: "viridis",
      setPalette: (p) => set({ palette: p }),
      audioEnabled: true,
      setAudioEnabled: (v) => set({ audioEnabled: v }),
      autoRotate: true,
      setAutoRotate: (v) => set({ autoRotate: v }),
      selectedClipId: "idle",
      setSelectedClipId: (id) => set({ selectedClipId: id }),
      realisticMode: false,
      setRealisticMode: (v) => set({ realisticMode: v }),
      anatomySceneLoading: true,
      setAnatomySceneLoading: (v) => set({ anatomySceneLoading: v }),
      floatingDamage: [],
      addFloatingDamage: (muscle, value, screen?) =>
        set((s) => ({
          floatingDamage: [
            ...s.floatingDamage,
            { id: `${muscle}-${Date.now()}`, muscle, value, screen },
          ].slice(-6),
        })),
      removeFloatingDamage: (id) =>
        set((s) => ({ floatingDamage: s.floatingDamage.filter((d) => d.id !== id) })),
      restTimerSeconds: 90,
      setRestTimerSeconds: (s) => set({ restTimerSeconds: s }),
      restTimerRunning: false,
      setRestTimerRunning: (r) => set({ restTimerRunning: r }),
    }),
    {
      name: "musclebuilder-ui",
      partialize: (s) => ({
        palette: s.palette,
        audioEnabled: s.audioEnabled,
        autoRotate: s.autoRotate,
        showSkin: s.showSkin,
        showMuscle: s.showMuscle,
        showSkeleton: s.showSkeleton,
        skinOpacity: s.skinOpacity,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.xrayEnabled = !state.showSkin && state.showMuscle && state.showSkeleton;
        }
      },
    },
  ),
);
