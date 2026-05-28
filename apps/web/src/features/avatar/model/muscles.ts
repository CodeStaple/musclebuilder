export const MUSCLE_GROUPS = [
  "pectoralis_upper",
  "pectoralis_lower",
  "anterior_deltoid",
  "lateral_deltoid",
  "posterior_deltoid",
  "biceps_brachii",
  "triceps_brachii",
  "forearm_flexors",
  "rectus_abdominis_upper",
  "rectus_abdominis_lower",
  "obliques",
  "trapezius",
  "latissimus_dorsi",
  "erector_spinae",
  "rhomboids",
  "gluteus_maximus",
  "quadriceps_rectus_femoris",
  "quadriceps_vastus_lateralis",
  "hamstrings",
  "adductors",
  "gastrocnemius",
  "soleus",
] as const;

export type MuscleId = (typeof MUSCLE_GROUPS)[number];

export type MuscleShape = "capsule" | "box" | "sphere";

export type Muscle3DLayout = {
  label: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number, number];
  shape: MuscleShape;
  mirror?: boolean;
};

/** 3D layout: Y-up humanoid ~2 units tall, origin at feet */
export const MUSCLE_3D_LAYOUT: Record<MuscleId, Muscle3DLayout> = {
  pectoralis_upper: { label: "Upper Chest", position: [0, 1.35, 0.12], size: [0.35, 0.12, 0.08], shape: "box" },
  pectoralis_lower: { label: "Lower Chest", position: [0, 1.22, 0.12], size: [0.3, 0.1, 0.08], shape: "box" },
  anterior_deltoid: { label: "Front Delt", position: [0.28, 1.45, 0.05], size: [0.12, 0.14, 0.12], shape: "capsule", mirror: true },
  lateral_deltoid: { label: "Side Delt", position: [0.32, 1.45, 0], size: [0.1, 0.12, 0.12], shape: "capsule", mirror: true },
  posterior_deltoid: { label: "Rear Delt", position: [0.26, 1.45, -0.08], size: [0.1, 0.12, 0.1], shape: "capsule", mirror: true },
  biceps_brachii: { label: "Biceps", position: [0.35, 1.25, 0.06], size: [0.08, 0.22, 0.08], shape: "capsule", mirror: true },
  triceps_brachii: { label: "Triceps", position: [0.36, 1.25, -0.04], size: [0.07, 0.2, 0.08], shape: "capsule", mirror: true },
  forearm_flexors: { label: "Forearms", position: [0.38, 1.0, 0.04], size: [0.06, 0.18, 0.06], shape: "capsule", mirror: true },
  rectus_abdominis_upper: { label: "Upper Abs", position: [0, 1.05, 0.14], size: [0.18, 0.14, 0.06], shape: "box" },
  rectus_abdominis_lower: { label: "Lower Abs", position: [0, 0.92, 0.14], size: [0.16, 0.12, 0.06], shape: "box" },
  obliques: { label: "Obliques", position: [0.14, 1.0, 0.1], size: [0.08, 0.2, 0.08], shape: "box", mirror: true },
  trapezius: { label: "Traps", position: [0, 1.55, -0.06], size: [0.4, 0.1, 0.08], shape: "box" },
  latissimus_dorsi: { label: "Lats", position: [0.2, 1.2, -0.08], size: [0.14, 0.28, 0.1], shape: "box", mirror: true },
  erector_spinae: { label: "Lower Back", position: [0, 1.15, -0.1], size: [0.1, 0.35, 0.08], shape: "box" },
  rhomboids: { label: "Rhomboids", position: [0.14, 1.4, -0.1], size: [0.1, 0.12, 0.06], shape: "box", mirror: true },
  gluteus_maximus: { label: "Glutes", position: [0.12, 0.82, -0.06], size: [0.14, 0.14, 0.12], shape: "sphere", mirror: true },
  quadriceps_rectus_femoris: { label: "Quads", position: [0.1, 0.55, 0.1], size: [0.1, 0.35, 0.1], shape: "capsule", mirror: true },
  quadriceps_vastus_lateralis: { label: "Vastus Lateralis", position: [0.16, 0.55, 0.06], size: [0.08, 0.32, 0.1], shape: "capsule", mirror: true },
  hamstrings: { label: "Hamstrings", position: [0.1, 0.55, -0.08], size: [0.1, 0.32, 0.1], shape: "capsule", mirror: true },
  adductors: { label: "Adductors", position: [0.06, 0.5, 0.02], size: [0.08, 0.28, 0.08], shape: "capsule", mirror: true },
  gastrocnemius: { label: "Calves", position: [0.1, 0.22, -0.02], size: [0.1, 0.22, 0.1], shape: "capsule", mirror: true },
  soleus: { label: "Soleus", position: [0.1, 0.15, 0], size: [0.08, 0.12, 0.08], shape: "capsule", mirror: true },
};

/** Legacy 2D layout kept for labels / a11y list */
export const MUSCLE_LAYOUT: Record<MuscleId, { label: string; cx: number; cy: number; rx: number; ry: number; side?: "L" | "R" | "C" }> =
  Object.fromEntries(
    MUSCLE_GROUPS.map((id) => {
      const m = MUSCLE_3D_LAYOUT[id];
      const cx = m.mirror ? 70 : 100;
      const cy = Math.round((2 - m.position[1]) * 120 + 80);
      return [id, { label: m.label, cx, cy, rx: 14, ry: 18, side: m.mirror ? "L" : "C" }];
    }),
  ) as Record<MuscleId, { label: string; cx: number; cy: number; rx: number; ry: number; side?: "L" | "R" | "C" }>;

export function getMuscleLabel(id: string): string {
  return MUSCLE_3D_LAYOUT[id as MuscleId]?.label ?? id.replace(/_/g, " ");
}

export function getMuscleWorldPosition(id: MuscleId, side: "L" | "R" | "C" = "C"): [number, number, number] {
  const layout = MUSCLE_3D_LAYOUT[id];
  const x = layout.mirror && side === "R" ? -layout.position[0] : layout.position[0];
  return [x, layout.position[1], layout.position[2]];
}

/** Sample heatmap shown when not signed in or API unavailable */
export const DEMO_HEATMAP: Record<string, number> = {
  pectoralis_upper: 0.68,
  pectoralis_lower: 0.52,
  anterior_deltoid: 0.45,
  lateral_deltoid: 0.38,
  posterior_deltoid: 0.32,
  biceps_brachii: 0.55,
  triceps_brachii: 0.28,
  forearm_flexors: 0.22,
  rectus_abdominis_upper: 0.22,
  rectus_abdominis_lower: 0.18,
  obliques: 0.25,
  trapezius: 0.35,
  latissimus_dorsi: 0.71,
  erector_spinae: 0.48,
  rhomboids: 0.4,
  gluteus_maximus: 0.62,
  quadriceps_rectus_femoris: 0.85,
  quadriceps_vastus_lateralis: 0.72,
  hamstrings: 0.58,
  adductors: 0.3,
  gastrocnemius: 0.41,
  soleus: 0.28,
};

export const DEMO_MUSCLE_EVENTS: Record<string, Array<{ timestamp: string; exercise: string; contribution: number }>> = {
  quadriceps_rectus_femoris: [
    { timestamp: new Date(Date.now() - 86400000).toISOString(), exercise: "Leg Press", contribution: 0.42 },
    { timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), exercise: "Squat", contribution: 0.38 },
  ],
  latissimus_dorsi: [
    { timestamp: new Date(Date.now() - 43200000).toISOString(), exercise: "Lat Pulldown", contribution: 0.35 },
    { timestamp: new Date(Date.now() - 86400000).toISOString(), exercise: "Barbell Row", contribution: 0.28 },
  ],
  pectoralis_upper: [
    { timestamp: new Date(Date.now() - 172800000).toISOString(), exercise: "Bench Press", contribution: 0.45 },
  ],
  biceps_brachii: [
    { timestamp: new Date(Date.now() - 86400000).toISOString(), exercise: "Barbell Curl", contribution: 0.32 },
  ],
  hamstrings: [
    { timestamp: new Date(Date.now() - 86400000 * 3).toISOString(), exercise: "Romanian Deadlift", contribution: 0.4 },
  ],
};

export function heatToColor(heat: number, palette: "viridis" | "ryb" = "viridis"): string {
  const t = Math.min(1, Math.max(0, heat));
  if (palette === "ryb") {
    if (t < 0.33) return `rgb(${Math.round(t * 3 * 100)}, ${Math.round(t * 3 * 150)}, 255)`;
    if (t < 0.66) return `rgb(255, ${Math.round((t - 0.33) * 3 * 200)}, 0)`;
    return `rgb(255, ${Math.round(50 + (t - 0.66) * 3 * 50)}, 0)`;
  }
  const r = Math.round(68 + t * 187);
  const g = Math.round(1 + t * 180);
  const b = Math.round(84 + (1 - t) * 80);
  return `rgb(${r},${g},${b})`;
}

export function heatToHex(heat: number, palette: "viridis" | "ryb" = "viridis"): string {
  const rgb = heatToColor(heat, palette);
  const m = rgb.match(/\d+/g);
  if (!m) return "#334155";
  return `#${m.map((n) => parseInt(n).toString(16).padStart(2, "0")).join("")}`;
}

export function meanHeat(heatmap: Record<string, { heat: number }>): number {
  const values = Object.values(heatmap).map((v) => v.heat);
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export const ANIMATION_CLIPS = [
  { id: "idle", label: "Idle", muscles: [] as MuscleId[] },
  { id: "squat", label: "Squat", muscles: ["quadriceps_rectus_femoris", "gluteus_maximus"] as MuscleId[] },
  { id: "bench", label: "Bench Press", muscles: ["pectoralis_upper", "anterior_deltoid"] as MuscleId[] },
  { id: "deadlift", label: "Deadlift", muscles: ["latissimus_dorsi", "gluteus_maximus", "hamstrings"] as MuscleId[] },
  { id: "row", label: "Barbell Row", muscles: ["latissimus_dorsi", "biceps_brachii"] as MuscleId[] },
  { id: "curl", label: "Biceps Curl", muscles: ["biceps_brachii"] as MuscleId[] },
  { id: "ohp", label: "Overhead Press", muscles: ["anterior_deltoid", "lateral_deltoid"] as MuscleId[] },
] as const;
