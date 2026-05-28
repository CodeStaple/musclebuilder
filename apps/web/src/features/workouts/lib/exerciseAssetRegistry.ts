import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

export const CHARACTER_URL = "/3d/character/default.glb";

export type Vec3 = [number, number, number];

export type ExerciseAssetConfig = {
  animationUrl: string;
  /** Mixamo search term shown in the missing-asset card */
  mixamoSearchTerm: string;
  /**
   * Name of a built-in clip in `character/default.glb` to fall back to when the
   * per-exercise animation file is missing. Used in "demo mode" so the viewer
   * always animates instead of showing the setup card.
   */
  placeholderClipName?: string;
  /** Position offset applied to the rigged character group */
  characterOffset: Vec3;
  /** Rotation offset (radians) applied to the character */
  characterRotation?: Vec3;
  /** Uniform scale for the Mixamo character (~1.7 m tall at scale 1) */
  characterScale?: number;
  /** Position offset for the procedural Technogym machine */
  machineOffset: Vec3;
  /** Whether to render the procedural machine alongside the character */
  showMachine: boolean;
  cameraTarget: Vec3;
  cameraPosition: Vec3;
};

export type AssetReadiness = "missing" | "placeholder" | "ready";

const BASE = "/3d/animations";

/** Per-pattern asset paths and scene framing tuned for Y Bot + procedural machine. */
export const EXERCISE_ASSET_REGISTRY: Record<AnimationPattern, ExerciseAssetConfig> = {
  chest_press: {
    animationUrl: `${BASE}/chest_press.glb`,
    mixamoSearchTerm: "Bench Press",
    placeholderClipName: "idle",
    characterOffset: [0, -0.05, 0.15],
    characterRotation: [0, Math.PI, 0],
    characterScale: 0.95,
    machineOffset: [0, 0, 0],
    showMachine: true,
    cameraTarget: [0, 1.0, 0.2],
    cameraPosition: [2.4, 1.5, 2.6],
  },
  overhead_press: {
    animationUrl: `${BASE}/overhead_press.glb`,
    mixamoSearchTerm: "Shoulder Press",
    placeholderClipName: "idle",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, -0.2],
    showMachine: true,
    cameraTarget: [0, 1.35, 0],
    cameraPosition: [2.2, 1.7, 2.8],
  },
  row: {
    animationUrl: `${BASE}/row.glb`,
    mixamoSearchTerm: "Cable Row",
    placeholderClipName: "walk",
    characterOffset: [0, 0, 0.1],
    characterRotation: [0, Math.PI, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0.1],
    showMachine: true,
    cameraTarget: [0, 1.0, 0],
    cameraPosition: [2.6, 1.4, 2.4],
  },
  pulldown: {
    animationUrl: `${BASE}/pulldown.glb`,
    mixamoSearchTerm: "Pulling",
    placeholderClipName: "idle",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: true,
    cameraTarget: [0, 1.5, 0],
    cameraPosition: [2.0, 1.8, 2.6],
  },
  squat: {
    animationUrl: `${BASE}/squat.glb`,
    mixamoSearchTerm: "Squats",
    placeholderClipName: "walk",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 0.9, 0],
    cameraPosition: [2.8, 1.2, 2.8],
  },
  deadlift: {
    animationUrl: `${BASE}/deadlift.glb`,
    mixamoSearchTerm: "Pick Up Heavy Object",
    placeholderClipName: "walk",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 0.7, 0],
    cameraPosition: [3.0, 1.0, 3.0],
  },
  hinge: {
    animationUrl: `${BASE}/hinge.glb`,
    mixamoSearchTerm: "Picking Up",
    placeholderClipName: "walk",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 0.8, 0],
    cameraPosition: [2.8, 1.1, 2.8],
  },
  curl: {
    animationUrl: `${BASE}/curl.glb`,
    mixamoSearchTerm: "Bicep Curl",
    placeholderClipName: "idle",
    characterOffset: [0.3, 0, 0],
    characterRotation: [0, -Math.PI / 6, 0],
    characterScale: 1,
    machineOffset: [-0.3, 0, 0],
    showMachine: true,
    cameraTarget: [0, 1.1, 0.2],
    cameraPosition: [2.0, 1.3, 2.4],
  },
  extension: {
    animationUrl: `${BASE}/extension.glb`,
    mixamoSearchTerm: "Triceps Press",
    placeholderClipName: "idle",
    characterOffset: [0.3, 0, 0],
    characterRotation: [0, -Math.PI / 6, 0],
    characterScale: 1,
    machineOffset: [-0.3, 0, 0],
    showMachine: true,
    cameraTarget: [0, 1.1, 0.2],
    cameraPosition: [2.0, 1.3, 2.4],
  },
  raise: {
    animationUrl: `${BASE}/raise.glb`,
    mixamoSearchTerm: "Lateral Raise",
    placeholderClipName: "idle",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 1.2, 0],
    cameraPosition: [2.4, 1.5, 2.6],
  },
  fly: {
    animationUrl: `${BASE}/fly.glb`,
    mixamoSearchTerm: "Hugging",
    placeholderClipName: "agree",
    characterOffset: [0, 0, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 1.1, 0],
    cameraPosition: [2.4, 1.4, 2.6],
  },
  isometric: {
    animationUrl: `${BASE}/isometric.glb`,
    mixamoSearchTerm: "Plank",
    placeholderClipName: "idle",
    characterOffset: [0, -0.3, 0],
    characterRotation: [0, Math.PI / 2, 0],
    characterScale: 1,
    machineOffset: [0, 0, 0],
    showMachine: false,
    cameraTarget: [0, 0.4, 0],
    cameraPosition: [2.5, 1.0, 2.5],
  },
};

export function getExerciseAssetConfig(pattern: AnimationPattern): ExerciseAssetConfig {
  return EXERCISE_ASSET_REGISTRY[pattern];
}

/** HEAD-check a GLB URL — returns false on 404 or network error. */
export async function checkGlbAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Three-state readiness:
 *   - "ready"       — both character and per-exercise animation are available
 *   - "placeholder" — character is available, animation is missing but a
 *                     `placeholderClipName` from the character's built-in clips
 *                     can stand in (demo mode, banner shown in the viewer)
 *   - "missing"     — character is unavailable; show the setup card
 */
export async function checkExerciseAssetsReady(
  pattern: AnimationPattern,
): Promise<AssetReadiness> {
  const cfg = getExerciseAssetConfig(pattern);
  const [characterOk, animationOk] = await Promise.all([
    checkGlbAvailable(CHARACTER_URL),
    checkGlbAvailable(cfg.animationUrl),
  ]);
  if (!characterOk) return "missing";
  if (animationOk) return "ready";
  if (cfg.placeholderClipName) return "placeholder";
  return "missing";
}
