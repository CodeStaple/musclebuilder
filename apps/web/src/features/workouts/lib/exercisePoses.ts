import { deg, lerp, neutralPose, type HumanoidPose } from "@/features/workouts/components/Humanoid3D";
import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

/**
 * Per-exercise procedural pose generator.
 * `phase` is 0..1 where 1 is the *finished* position (lockout / fully extended)
 * and 0 is the *start* position (stretched / loaded).
 *
 * Also returns equipment positions so the scene can render bars/handles in sync.
 */

export type EquipmentRig = {
  kind:
    | "barbell"
    | "dumbbell"
    | "machine_handle"
    | "cable_handle"
    | "bench"
    | "seat"
    | "rack"
    | "none";
  /** Endpoint positions for connectables (bars, cables) in world coords */
  primary?: [number, number, number];
  secondary?: [number, number, number];
  /** Single object position */
  position?: [number, number, number];
  rotation?: [number, number, number];
};

export type ExerciseFrame = {
  pose: HumanoidPose;
  equipment: EquipmentRig[];
};

export function frameFor(pattern: AnimationPattern, phase: number): ExerciseFrame {
  switch (pattern) {
    case "chest_press":
      return chestPress(phase);
    case "overhead_press":
      return overheadPress(phase);
    case "row":
      return row(phase);
    case "pulldown":
      return pulldown(phase);
    case "squat":
      return squat(phase);
    case "deadlift":
      return deadlift(phase);
    case "hinge":
      return hinge(phase);
    case "curl":
      return curl(phase);
    case "extension":
      return extension(phase);
    case "raise":
      return lateralRaise(phase);
    case "fly":
      return fly(phase);
    case "isometric":
      return plank();
    default:
      return { pose: neutralPose(), equipment: [] };
  }
}

// ─────────────────────────────────────────────────────────────────────
// Chest press (seated machine) — body faces +Z, arms push forward
// ─────────────────────────────────────────────────────────────────────
function chestPress(phase: number): ExerciseFrame {
  // Knees bent 90° because the lifter is sitting on the seat
  const seatY = 0.45;
  const handleZ = lerp(0.25, 0.85, phase);
  const handleY = seatY + 0.85;

  const elbow = deg(lerp(95, 8, phase));

  return {
    pose: {
      position: [0, -0.4, 0], // lower body so seat is grounded
      spineFlex: 0,
      shoulderL: { flex: deg(90), abduct: deg(20), rotate: 0 },
      shoulderR: { flex: deg(90), abduct: deg(20), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
      hipL: { flex: deg(90), abduct: 0 },
      hipR: { flex: deg(90), abduct: 0 },
      kneeL: deg(90),
      kneeR: deg(90),
    },
    equipment: [
      { kind: "seat", position: [0, 0.42, -0.05], rotation: [0, 0, 0] },
      { kind: "machine_handle", position: [-0.36, handleY, handleZ] },
      { kind: "machine_handle", position: [0.36, handleY, handleZ] },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Standing overhead press — bar moves vertically
// ─────────────────────────────────────────────────────────────────────
function overheadPress(phase: number): ExerciseFrame {
  // Top: arms straight overhead (flex ≈ 180°)
  // Bottom: arms at shoulder, elbow bent ≈ 90°
  const flex = deg(lerp(110, 175, phase));
  const elbow = deg(lerp(85, 5, phase));
  const barY = 1.4 + phase * 0.55;
  return {
    pose: {
      ...neutralPose(),
      shoulderL: { flex, abduct: deg(8), rotate: 0 },
      shoulderR: { flex, abduct: deg(8), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
    },
    equipment: [
      { kind: "barbell", primary: [-0.45, barY, 0.1], secondary: [0.45, barY, 0.1] },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Seated cable row — handle pulled toward the body
// ─────────────────────────────────────────────────────────────────────
function row(phase: number): ExerciseFrame {
  const handleZ = lerp(0.7, 0.3, phase); // phase=1 → pulled close
  const elbow = deg(lerp(15, 95, phase));
  const flex = deg(lerp(90, 70, phase));
  return {
    pose: {
      position: [0, -0.4, 0],
      spineFlex: deg(8),
      shoulderL: { flex, abduct: deg(12), rotate: 0 },
      shoulderR: { flex, abduct: deg(12), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
      hipL: { flex: deg(85), abduct: 0 },
      hipR: { flex: deg(85), abduct: 0 },
      kneeL: deg(20),
      kneeR: deg(20),
    },
    equipment: [
      { kind: "seat", position: [0, 0.42, -0.05] },
      { kind: "cable_handle", position: [0, 1.0, handleZ] },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Lat pulldown — bar pulled down to chest
// ─────────────────────────────────────────────────────────────────────
function pulldown(phase: number): ExerciseFrame {
  // phase=1 → bar at chest, elbows down. phase=0 → arms reach overhead.
  const flex = deg(lerp(170, 110, phase));
  const elbow = deg(lerp(10, 85, phase));
  const barY = lerp(1.95, 1.45, phase);
  return {
    pose: {
      position: [0, -0.4, 0],
      spineFlex: deg(-6),
      shoulderL: { flex, abduct: deg(28), rotate: 0 },
      shoulderR: { flex, abduct: deg(28), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
      hipL: { flex: deg(85), abduct: 0 },
      hipR: { flex: deg(85), abduct: 0 },
      kneeL: deg(90),
      kneeR: deg(90),
    },
    equipment: [
      { kind: "seat", position: [0, 0.42, -0.05] },
      { kind: "barbell", primary: [-0.55, barY, 0.2], secondary: [0.55, barY, 0.2] },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Back squat — bar across traps
// ─────────────────────────────────────────────────────────────────────
function squat(phase: number): ExerciseFrame {
  // phase=1 → standing, phase=0 → bottom of squat
  const hipFlex = deg(lerp(90, 5, phase));
  const kneeFlex = deg(lerp(100, 5, phase));
  const spineFlex = deg(lerp(25, 5, phase));
  // The pelvis drops as we squat; offset body Y down so feet stay planted
  const bodyY = lerp(-0.18, 0, phase);
  const barY = lerp(1.05, 1.42, phase);
  return {
    pose: {
      position: [0, bodyY, 0],
      spineFlex,
      shoulderL: { flex: deg(160), abduct: deg(30), rotate: 0 },
      shoulderR: { flex: deg(160), abduct: deg(30), rotate: 0 },
      elbowL: deg(80),
      elbowR: deg(80),
      hipL: { flex: hipFlex, abduct: deg(6) },
      hipR: { flex: hipFlex, abduct: deg(6) },
      kneeL: kneeFlex,
      kneeR: kneeFlex,
    },
    equipment: [{ kind: "barbell", primary: [-0.6, barY, -0.05], secondary: [0.6, barY, -0.05] }],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Deadlift — bar lifted from floor
// ─────────────────────────────────────────────────────────────────────
function deadlift(phase: number): ExerciseFrame {
  // phase=1 → standing lockout, phase=0 → bar on floor
  const hipFlex = deg(lerp(85, 0, phase));
  const kneeFlex = deg(lerp(60, 5, phase));
  const spineFlex = deg(lerp(45, 0, phase));
  const armFlex = deg(lerp(95, 5, phase)); // arms swing back to vertical at lockout
  const bodyY = lerp(-0.12, 0, phase);
  const barY = lerp(0.18, 0.7, phase);
  return {
    pose: {
      position: [0, bodyY, 0],
      spineFlex,
      shoulderL: { flex: armFlex, abduct: deg(5), rotate: 0 },
      shoulderR: { flex: armFlex, abduct: deg(5), rotate: 0 },
      elbowL: 0,
      elbowR: 0,
      hipL: { flex: hipFlex, abduct: 0 },
      hipR: { flex: hipFlex, abduct: 0 },
      kneeL: kneeFlex,
      kneeR: kneeFlex,
    },
    equipment: [{ kind: "barbell", primary: [-0.6, barY, 0.05], secondary: [0.6, barY, 0.05] }],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Hip hinge / RDL — bar travels mid-thigh to mid-shin
// ─────────────────────────────────────────────────────────────────────
function hinge(phase: number): ExerciseFrame {
  const spineFlex = deg(lerp(65, 0, phase));
  const hipFlex = deg(lerp(70, 0, phase));
  const kneeFlex = deg(12);
  const barY = lerp(0.45, 0.95, phase);
  return {
    pose: {
      spineFlex,
      shoulderL: { flex: deg(15), abduct: deg(8), rotate: 0 },
      shoulderR: { flex: deg(15), abduct: deg(8), rotate: 0 },
      elbowL: 0,
      elbowR: 0,
      hipL: { flex: hipFlex, abduct: 0 },
      hipR: { flex: hipFlex, abduct: 0 },
      kneeL: kneeFlex,
      kneeR: kneeFlex,
    },
    equipment: [{ kind: "barbell", primary: [-0.55, barY, 0.18], secondary: [0.55, barY, 0.18] }],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Barbell curl — elbow flex, upper arm pinned at sides
// ─────────────────────────────────────────────────────────────────────
function curl(phase: number): ExerciseFrame {
  const elbow = deg(lerp(8, 145, phase));
  const barY = lerp(0.95, 1.45, phase);
  return {
    pose: {
      ...neutralPose(),
      shoulderL: { flex: deg(5), abduct: deg(6), rotate: 0 },
      shoulderR: { flex: deg(5), abduct: deg(6), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
    },
    equipment: [{ kind: "barbell", primary: [-0.35, barY, 0.18], secondary: [0.35, barY, 0.18] }],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Triceps extension (pushdown) — elbows pinned, forearms push down
// ─────────────────────────────────────────────────────────────────────
function extension(phase: number): ExerciseFrame {
  const elbow = deg(lerp(95, 5, phase));
  const cableY = lerp(1.25, 1.0, phase);
  return {
    pose: {
      ...neutralPose(),
      shoulderL: { flex: deg(40), abduct: deg(15), rotate: 0 },
      shoulderR: { flex: deg(40), abduct: deg(15), rotate: 0 },
      elbowL: elbow,
      elbowR: elbow,
    },
    equipment: [{ kind: "cable_handle", position: [0, cableY, 0.25] }],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Lateral raise — arms sweep from sides to shoulder height
// ─────────────────────────────────────────────────────────────────────
function lateralRaise(phase: number): ExerciseFrame {
  const abduct = deg(lerp(8, 85, phase));
  return {
    pose: {
      ...neutralPose(),
      shoulderL: { flex: 0, abduct, rotate: 0 },
      shoulderR: { flex: 0, abduct, rotate: 0 },
      elbowL: deg(15),
      elbowR: deg(15),
    },
    equipment: [],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Cable / pec fly — arms sweep horizontally
// ─────────────────────────────────────────────────────────────────────
function fly(phase: number): ExerciseFrame {
  // phase=1 → arms together (peak contraction)
  // phase=0 → arms wide (stretch)
  const abduct = deg(lerp(95, 25, phase));
  return {
    pose: {
      ...neutralPose(),
      shoulderL: { flex: deg(75), abduct, rotate: 0 },
      shoulderR: { flex: deg(75), abduct, rotate: 0 },
      elbowL: deg(20),
      elbowR: deg(20),
    },
    equipment: [],
  };
}

// ─────────────────────────────────────────────────────────────────────
// Plank — held static
// ─────────────────────────────────────────────────────────────────────
function plank(): ExerciseFrame {
  return {
    pose: {
      position: [0, -0.3, 0],
      rotation: [-deg(75), 0, 0],
      spineFlex: 0,
      shoulderL: { flex: deg(90), abduct: deg(12), rotate: 0 },
      shoulderR: { flex: deg(90), abduct: deg(12), rotate: 0 },
      elbowL: deg(90),
      elbowR: deg(90),
      hipL: { flex: 0, abduct: 0 },
      hipR: { flex: 0, abduct: 0 },
      kneeL: 0,
      kneeR: 0,
    },
    equipment: [],
  };
}
