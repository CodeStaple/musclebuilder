export type RawExercise = {
  id: string;
  name: string;
  primary_muscles?: Record<string, number> | string[];
  secondary_muscles?: Record<string, number> | string[];
  equipment_ids?: string[];
  equipment?: string[];
  movement_pattern?: string;
  default_sets?: number;
  default_reps?: number;
  default_rpe?: number;
  default_rest_s?: number;
  split_tags?: string[];
  cues?: string[];
};

export type DisplayExercise = {
  id: string;
  name: string;
  muscles: string[];
  primary_muscle: string;
  muscle_group: MuscleGroup;
  equipment: string;
  defaults: { sets: number; reps: number; rpe: number; rest_s: number };
  cues: string[];
  split_tags: string[];
};

export type MuscleGroup = "chest" | "back" | "legs" | "shoulders" | "arms" | "core" | "other";

const MUSCLE_LABELS: Record<string, string> = {
  pectoralis_upper: "upper chest",
  pectoralis_lower: "lower chest",
  pectoralis_major: "chest",
  anterior_deltoid: "front delt",
  lateral_deltoid: "side delt",
  posterior_deltoid: "rear delt",
  deltoid: "shoulder",
  biceps_brachii: "biceps",
  biceps_brachii_long_head: "biceps",
  biceps_brachii_short_head: "biceps",
  brachialis: "brachialis",
  brachioradialis: "forearm",
  triceps_brachii: "triceps",
  triceps_long_head: "triceps",
  triceps_lateral_head: "triceps",
  triceps_medial_head: "triceps",
  latissimus_dorsi: "lats",
  trapezius_upper: "upper traps",
  trapezius_middle: "mid traps",
  trapezius_lower: "lower traps",
  rhomboids: "rhomboids",
  teres_major: "teres",
  rectus_abdominis: "abs",
  rectus_abdominis_upper: "upper abs",
  rectus_abdominis_lower: "lower abs",
  obliques: "obliques",
  serratus_anterior: "serratus",
  erector_spinae: "lower back",
  gluteus_maximus: "glutes",
  gluteus_medius: "glute med",
  quadriceps: "quads",
  quadriceps_rectus_femoris: "quads",
  quadriceps_vastus_lateralis: "quads",
  quadriceps_vastus_medialis: "quads",
  hamstrings: "hamstrings",
  hamstring_biceps_femoris: "hamstrings",
  adductors: "adductors",
  gastrocnemius: "calves",
  soleus: "calves",
  tibialis_anterior: "shin",
};

const MUSCLE_GROUP_MAP: Record<string, MuscleGroup> = {
  pectoralis_upper: "chest",
  pectoralis_lower: "chest",
  pectoralis_major: "chest",
  serratus_anterior: "chest",
  latissimus_dorsi: "back",
  trapezius_upper: "back",
  trapezius_middle: "back",
  trapezius_lower: "back",
  rhomboids: "back",
  teres_major: "back",
  erector_spinae: "back",
  quadriceps: "legs",
  quadriceps_rectus_femoris: "legs",
  quadriceps_vastus_lateralis: "legs",
  quadriceps_vastus_medialis: "legs",
  hamstrings: "legs",
  hamstring_biceps_femoris: "legs",
  gluteus_maximus: "legs",
  gluteus_medius: "legs",
  adductors: "legs",
  gastrocnemius: "legs",
  soleus: "legs",
  tibialis_anterior: "legs",
  anterior_deltoid: "shoulders",
  lateral_deltoid: "shoulders",
  posterior_deltoid: "shoulders",
  deltoid: "shoulders",
  biceps_brachii: "arms",
  biceps_brachii_long_head: "arms",
  biceps_brachii_short_head: "arms",
  brachialis: "arms",
  brachioradialis: "arms",
  triceps_brachii: "arms",
  triceps_long_head: "arms",
  triceps_lateral_head: "arms",
  triceps_medial_head: "arms",
  rectus_abdominis: "core",
  rectus_abdominis_upper: "core",
  rectus_abdominis_lower: "core",
  obliques: "core",
};

function muscleKeys(value: RawExercise["primary_muscles"]): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  return Object.entries(value)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
}

function equipmentSummary(ids: string[]): string {
  if (!ids.length) return "bodyweight";
  const first = ids[0];
  if (/barbell|bar$/.test(first)) return "barbell";
  if (/dumbbell|db_/.test(first)) return "dumbbell";
  if (/cable/.test(first)) return "cable";
  if (/machine|press|pulldown|row|extension|curl_machine/.test(first)) return "machine";
  if (/bench/.test(first) || ids.length === 1) return "bodyweight";
  return first.split("_").slice(-1)[0] ?? "other";
}

export function toDisplayExercise(raw: RawExercise): DisplayExercise {
  const muscleKeysList = muscleKeys(raw.primary_muscles);
  const primary = muscleKeysList[0] ?? "other";
  const muscles = muscleKeysList.map((k) => MUSCLE_LABELS[k] ?? k.replace(/_/g, " "));
  const muscle_group: MuscleGroup = MUSCLE_GROUP_MAP[primary] ?? "other";
  const equipmentList = raw.equipment_ids ?? raw.equipment ?? [];
  return {
    id: raw.id,
    name: raw.name,
    muscles,
    primary_muscle: muscles[0] ?? "other",
    muscle_group,
    equipment: equipmentSummary(equipmentList),
    defaults: {
      sets: raw.default_sets ?? 3,
      reps: raw.default_reps ?? 8,
      rpe: raw.default_rpe ?? 8,
      rest_s: raw.default_rest_s ?? 90,
    },
    cues: raw.cues ?? [],
    split_tags: raw.split_tags ?? [],
  };
}

/** Popular fallback shown when the user has no recents AND backend is unreachable. */
export const POPULAR_EXERCISES: DisplayExercise[] = [
  {
    id: "barbell_bench_press",
    name: "Barbell Bench Press",
    muscles: ["lower chest", "upper chest"],
    primary_muscle: "lower chest",
    muscle_group: "chest",
    equipment: "barbell",
    defaults: { sets: 4, reps: 8, rpe: 8, rest_s: 120 },
    cues: ["Retract scapula", "Touch chest"],
    split_tags: ["push"],
  },
  {
    id: "barbell_back_squat",
    name: "Barbell Back Squat",
    muscles: ["quads", "glutes"],
    primary_muscle: "quads",
    muscle_group: "legs",
    equipment: "barbell",
    defaults: { sets: 4, reps: 6, rpe: 8, rest_s: 180 },
    cues: ["Brace core", "Knees track toes"],
    split_tags: ["legs"],
  },
  {
    id: "deadlift",
    name: "Deadlift",
    muscles: ["hamstrings", "glutes", "lower back"],
    primary_muscle: "hamstrings",
    muscle_group: "legs",
    equipment: "barbell",
    defaults: { sets: 3, reps: 5, rpe: 8, rest_s: 180 },
    cues: ["Hinge hips", "Neutral spine"],
    split_tags: ["pull", "legs"],
  },
  {
    id: "overhead_press",
    name: "Overhead Press",
    muscles: ["front delt", "triceps"],
    primary_muscle: "front delt",
    muscle_group: "shoulders",
    equipment: "barbell",
    defaults: { sets: 4, reps: 8, rpe: 8, rest_s: 120 },
    cues: ["Glutes tight"],
    split_tags: ["push"],
  },
  {
    id: "barbell_row",
    name: "Barbell Row",
    muscles: ["lats", "mid traps"],
    primary_muscle: "lats",
    muscle_group: "back",
    equipment: "barbell",
    defaults: { sets: 4, reps: 8, rpe: 8, rest_s: 90 },
    cues: ["Pull to hip"],
    split_tags: ["pull"],
  },
  {
    id: "lat_pulldown",
    name: "Lat Pulldown",
    muscles: ["lats"],
    primary_muscle: "lats",
    muscle_group: "back",
    equipment: "cable",
    defaults: { sets: 3, reps: 10, rpe: 8, rest_s: 90 },
    cues: [],
    split_tags: ["pull"],
  },
  {
    id: "romanian_deadlift",
    name: "Romanian Deadlift",
    muscles: ["hamstrings", "glutes"],
    primary_muscle: "hamstrings",
    muscle_group: "legs",
    equipment: "barbell",
    defaults: { sets: 3, reps: 10, rpe: 8, rest_s: 120 },
    cues: [],
    split_tags: ["legs", "pull"],
  },
  {
    id: "leg_press",
    name: "Leg Press",
    muscles: ["quads", "glutes"],
    primary_muscle: "quads",
    muscle_group: "legs",
    equipment: "machine",
    defaults: { sets: 3, reps: 12, rpe: 8, rest_s: 90 },
    cues: [],
    split_tags: ["legs"],
  },
  {
    id: "lateral_raise",
    name: "Lateral Raise",
    muscles: ["side delt"],
    primary_muscle: "side delt",
    muscle_group: "shoulders",
    equipment: "dumbbell",
    defaults: { sets: 3, reps: 15, rpe: 8, rest_s: 60 },
    cues: [],
    split_tags: ["push"],
  },
  {
    id: "barbell_curl",
    name: "Barbell Curl",
    muscles: ["biceps"],
    primary_muscle: "biceps",
    muscle_group: "arms",
    equipment: "barbell",
    defaults: { sets: 3, reps: 12, rpe: 8, rest_s: 60 },
    cues: [],
    split_tags: ["pull"],
  },
  {
    id: "triceps_pushdown",
    name: "Triceps Pushdown",
    muscles: ["triceps"],
    primary_muscle: "triceps",
    muscle_group: "arms",
    equipment: "cable",
    defaults: { sets: 3, reps: 12, rpe: 8, rest_s: 60 },
    cues: [],
    split_tags: ["push"],
  },
  {
    id: "pull_up",
    name: "Pull-up",
    muscles: ["lats", "biceps"],
    primary_muscle: "lats",
    muscle_group: "back",
    equipment: "bodyweight",
    defaults: { sets: 3, reps: 8, rpe: 8, rest_s: 90 },
    cues: [],
    split_tags: ["pull"],
  },
];

export const MUSCLE_GROUPS: Array<{ id: MuscleGroup; label: string }> = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "legs", label: "Legs" },
  { id: "shoulders", label: "Shoulders" },
  { id: "arms", label: "Arms" },
  { id: "core", label: "Core" },
];
