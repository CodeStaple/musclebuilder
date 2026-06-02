import { DEMO_MUSCLE_EVENTS, getMuscleLabel, type MuscleId } from "../model/muscles";

export type MuscleStatusKey = "fresh" | "working" | "fatigued";

export interface MuscleStatus {
  key: MuscleStatusKey;
  label: string;
  color: string;
}

/** Heat -> recovery status bucket (shared by the heatmap legend). */
export function muscleStatus(heat: number): MuscleStatus {
  if (heat >= 0.66) return { key: "fatigued", label: "Fatigued", color: "#ef4444" };
  if (heat >= 0.4) return { key: "working", label: "Working", color: "#fbbf24" };
  return { key: "fresh", label: "Fresh", color: "#34d399" };
}

const FULL_RECOVERY_HOURS = 48;

/** Rough hours-to-fresh estimate from residual heat. */
export function recoveryHours(heat: number): number {
  return Math.round(Math.max(0, Math.min(1, heat)) * FULL_RECOVERY_HOURS);
}

/** Primary movement suggestion per muscle (used in coach cues). */
const MOVEMENT: Record<MuscleId, string> = {
  pectoralis_upper: "incline barbell press",
  pectoralis_lower: "weighted dips",
  anterior_deltoid: "overhead press",
  lateral_deltoid: "lateral raises",
  posterior_deltoid: "reverse pec-deck",
  biceps_brachii: "incline dumbbell curls",
  triceps_brachii: "cable pushdowns",
  forearm_flexors: "wrist curls",
  rectus_abdominis_upper: "cable crunches",
  rectus_abdominis_lower: "hanging leg raises",
  obliques: "cable woodchops",
  trapezius: "barbell shrugs",
  latissimus_dorsi: "lat pulldowns",
  erector_spinae: "back extensions",
  rhomboids: "chest-supported rows",
  gluteus_maximus: "hip thrusts",
  quadriceps_rectus_femoris: "back squats",
  quadriceps_vastus_lateralis: "leg press",
  hamstrings: "Romanian deadlifts",
  adductors: "adductor machine",
  gastrocnemius: "standing calf raises",
  soleus: "seated calf raises",
};

export function muscleMovement(muscle: MuscleId): string {
  return MOVEMENT[muscle] ?? "a compound lift";
}

export interface CoachRecommendation {
  /** Short imperative headline. */
  headline: string;
  /** One-paragraph rationale. */
  detail: string;
  /** Prescription chip, e.g. "3 sets · 8–12 @ RPE 7". */
  prescription: string;
  /** Actionable cue referencing a movement. */
  cue: string;
  /** Whether heavy direct work is advisable today. */
  trainable: boolean;
}

/**
 * Deterministic "AI coach" next-steps recommendation derived purely from the
 * muscle's current heat/recovery. No backend — instant and works for the
 * public marketing showcase and logged-in users alike.
 */
export function coachRecommendation(muscle: MuscleId, heat: number): CoachRecommendation {
  const label = getMuscleLabel(muscle);
  const move = muscleMovement(muscle);
  const status = muscleStatus(heat);
  const hrs = recoveryHours(heat);

  if (status.key === "fatigued") {
    return {
      headline: `Let your ${label.toLowerCase()} recover`,
      detail: `High residual fatigue — full recovery in roughly ${hrs}h. Skip heavy direct work today; light mobility or blood-flow sets only so you don't blunt growth.`,
      prescription: "Rest · or 1×15–20 light",
      cue: `Come back to ${move} once heat drops below 40%.`,
      trainable: false,
    };
  }

  if (status.key === "working") {
    return {
      headline: `${label} is ready for moderate work`,
      detail: `Partly recovered — about ${hrs}h from fully fresh. A moderate session is fine: keep 1–2 reps in reserve and save your top sets for a fresher day.`,
      prescription: "3 sets · 8–12 @ RPE 7–8",
      cue: `Today's pick: ${move}.`,
      trainable: true,
    };
  }

  return {
    headline: `${label} is fresh — hit it hard`,
    detail: `Fully recovered and primed for a growth stimulus. Push close to failure and add load or a rep versus last session to keep progressing.`,
    prescription: "3–5 sets · 6–12 @ RPE 8–9",
    cue: `Lead with ${move}.`,
    trainable: true,
  };
}

export interface MuscleProgress {
  /** 0–1 recovered fraction. */
  recovery: number;
  /** Estimated trained sets in the last 7 days (demo-derived, deterministic). */
  weeklySets: number;
  /** Human "x ago" since last stimulus, or null if none on record. */
  lastTrained: string | null;
  /** Coarse trend of accumulated stimulus. */
  trend: "up" | "flat" | "down";
}

function formatAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const hours = Math.round(ms / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

/** Stable pseudo-value in [min,max] from a muscle id, so demo metadata is consistent. */
function stableFrom(muscle: string, min: number, max: number): number {
  let h = 0;
  for (let i = 0; i < muscle.length; i++) h = (h * 31 + muscle.charCodeAt(i)) >>> 0;
  return min + (h % (max - min + 1));
}

/**
 * Granular per-muscle progress metadata. Uses recorded stimulus events when
 * present, otherwise a stable deterministic estimate so the panel never shows
 * an empty/zeroed state in the showcase.
 */
export function muscleProgress(
  muscle: MuscleId,
  heat: number,
  events?: Array<{ timestamp: string; exercise: string; contribution: number }>,
): MuscleProgress {
  const evts = events ?? DEMO_MUSCLE_EVENTS[muscle] ?? [];
  const baseSets = stableFrom(muscle, 6, 18);
  const weeklySets = evts.length > 0 ? Math.max(baseSets, evts.length * 6) : baseSets;
  const lastTrained = evts.length > 0 ? formatAgo(evts[0].timestamp) : null;
  const trend: MuscleProgress["trend"] = heat >= 0.6 ? "up" : heat >= 0.35 ? "flat" : "down";
  return { recovery: 1 - heat, weeklySets, lastTrained, trend };
}
