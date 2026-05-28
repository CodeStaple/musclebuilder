/**
 * Step-by-step technique guides per exercise.
 * Specific overrides for major lifts, with movement-pattern fallbacks so
 * every catalog exercise has *something* to show.
 */
export type TechniqueGuide = {
  setup: string[];
  execution: string[];
  breathing: string;
  /** Common safety/form errors */
  red_flags: string[];
  /** Visual movement pattern for the animated diagram */
  animation: AnimationPattern;
};

export type AnimationPattern =
  | "chest_press"
  | "overhead_press"
  | "row"
  | "pulldown"
  | "squat"
  | "deadlift"
  | "hinge"
  | "curl"
  | "extension"
  | "raise"
  | "fly"
  | "isometric";

const PRESS: TechniqueGuide = {
  setup: [
    "Sit upright, full back contact with the pad, feet planted shoulder-width apart.",
    "Grip the handles at mid-chest height — wrists stacked over elbows, knuckles facing forward.",
    "Brace your core, retract scapulae down and back so the shoulder blades stay set against the pad.",
  ],
  execution: [
    "Press the handles forward and slightly up along an arc until elbows are nearly locked (don't slam the joint).",
    "Pause for one count at full extension — squeeze chest and triceps.",
    "Lower under control over 2–3 seconds until handles align with mid-chest, elbows ~75° from torso.",
  ],
  breathing: "Inhale during the eccentric (return), brace, exhale through the press.",
  red_flags: [
    "Flaring elbows past 90° from the torso — shoulder strain.",
    "Letting the shoulder blades round forward against the pad.",
    "Locking out so hard the elbow joint absorbs the load.",
  ],
  animation: "chest_press",
};

const OVERHEAD_PRESS: TechniqueGuide = {
  setup: [
    "Stand or sit with feet hip-width apart; squeeze glutes to lock the pelvis.",
    "Grip the bar/handles just outside shoulder width, elbows under the wrists.",
    "Bar starts at front delts; chest tall, ribs over hips, slight chin tuck.",
  ],
  execution: [
    "Drive the bar straight overhead, moving your head slightly forward as it clears.",
    "Lockout with biceps near the ears — shrug traps up to finish.",
    "Lower over 2 seconds back to front-delt height with bar path stacked over mid-foot.",
  ],
  breathing: "Inhale and brace before the press, exhale at lockout.",
  red_flags: [
    "Hyperextending the lower back to clear the bar.",
    "Bar drifting forward of the mid-foot.",
    "Soft glutes — leads to lumbar load instead of vertical force.",
  ],
  animation: "overhead_press",
};

const ROW: TechniqueGuide = {
  setup: [
    "Hinge at the hips ~45° (or sit at the cable row), spine neutral.",
    "Grip the handle / bar with arms long, shoulders depressed but not shrugged.",
    "Brace the core — ribcage stacked, no rounding of the lumbar.",
  ],
  execution: [
    "Lead with the elbows: pull toward the lower ribs, not the chest.",
    "Squeeze mid-back at the top, holding for one count.",
    "Lower over 2 seconds, letting the scapulae protract slightly at the bottom for a full stretch.",
  ],
  breathing: "Exhale on the pull, inhale on the return.",
  red_flags: [
    "Jerking with the lower back to start the rep.",
    "Pulling the bar to the upper chest — shifts work to upper traps and biceps.",
    "Losing the neutral spine in the bottom stretch.",
  ],
  animation: "row",
};

const PULLDOWN: TechniqueGuide = {
  setup: [
    "Lock knees under the pad; sit tall, slight backward lean ~15°.",
    "Grip just outside shoulders for lat focus, palms forward (or supinated for a chin-style pulldown).",
    "Depress shoulders so traps stay down throughout.",
  ],
  execution: [
    "Initiate by pulling shoulder blades down and back, then drive elbows toward your sides.",
    "Stop when the bar/handle reaches collarbone height — no further; that's biceps recruitment territory.",
    "Return over 2 seconds, allowing the lats to fully stretch overhead.",
  ],
  breathing: "Exhale on the pull, inhale during the eccentric stretch.",
  red_flags: [
    "Using momentum and leaning back excessively.",
    "Cutting the eccentric short — letting the weight pull the arms up.",
    "Pulling behind the neck — shoulder mobility cost is rarely worth it.",
  ],
  animation: "pulldown",
};

const SQUAT: TechniqueGuide = {
  setup: [
    "Bar across upper traps (high-bar) or rear delts (low-bar); grip just outside shoulders.",
    "Feet shoulder-width, toes slightly out 10–20°.",
    "Brace 360° — diaphragm full, obliques active.",
  ],
  execution: [
    "Break at the hips and knees simultaneously, sitting between your hips.",
    "Descend under control until thighs are parallel or just below.",
    "Drive the floor away, knees tracking over toes, hips and shoulders rising at the same rate.",
  ],
  breathing: "Big breath at the top, hold through the descent and ascent, exhale at lockout.",
  red_flags: [
    "Knees collapsing inward.",
    "Excessive forward lean from weak quads or limited ankle mobility.",
    "Loss of brace at the bottom — leads to butt-wink and lumbar flexion.",
  ],
  animation: "squat",
};

const DEADLIFT: TechniqueGuide = {
  setup: [
    "Bar over mid-foot, shins just touching when you reach down.",
    "Shoulder blades over the bar, lats engaged ('protect your armpits').",
    "Hips below shoulders, neutral spine, big diaphragm brace.",
  ],
  execution: [
    "Push the floor away — legs initiate, hips and shoulders rise together.",
    "Bar drags up the legs in a straight vertical path.",
    "Lockout standing tall: glutes squeezed, ribs down. Lower with control by hinging hips first.",
  ],
  breathing: "Inhale and brace at the bottom; exhale at the top of the lockout.",
  red_flags: [
    "Hips shooting up first, turning the lift into a stiff-leg.",
    "Rounded lumbar at the start — back-first pull.",
    "Hyperextending at lockout instead of squeezing glutes.",
  ],
  animation: "deadlift",
};

const HINGE_RDL: TechniqueGuide = {
  setup: [
    "Stand with feet hip-width; bar over mid-foot, soft knees (slight bend, fixed throughout).",
    "Brace, lats packed, bar travels just in front of the thighs.",
  ],
  execution: [
    "Push your hips back, keeping shins vertical.",
    "Stop when you feel a strong stretch in the hamstrings (typically just below the knee).",
    "Drive hips through to stand tall — squeeze glutes hard at lockout.",
  ],
  breathing: "Inhale on the hinge, exhale on the drive up.",
  red_flags: [
    "Bending the knees further mid-rep — turns it into a deadlift.",
    "Rounded lower back from chasing extra range.",
    "Hyperextending at the top.",
  ],
  animation: "hinge",
};

const CURL: TechniqueGuide = {
  setup: [
    "Stand or sit tall, elbows pinned at your sides.",
    "Pronated, supinated, or neutral grip depending on variation.",
    "Hands relaxed, no death grip on the bar.",
  ],
  execution: [
    "Curl by flexing the elbow only — don't swing or kick.",
    "Top: forearm just past vertical; squeeze biceps for one count.",
    "Lower over 2–3 seconds, fully extending without locking the elbow joint.",
  ],
  breathing: "Exhale on the curl, inhale on the return.",
  red_flags: [
    "Elbow drift forward — turns into a front raise.",
    "Bouncing the bottom out of an over-stretched position.",
    "Using the torso to swing the weight up.",
  ],
  animation: "curl",
};

const EXTENSION: TechniqueGuide = {
  setup: [
    "Pin elbows in close, slightly in front of the torso for tension at the bottom.",
    "Use a neutral grip on rope or straight grip on a bar.",
    "Brace the core, no rocking.",
  ],
  execution: [
    "Extend the elbow against the resistance, focus on the triceps long head.",
    "Pause at full extension, squeeze one count.",
    "Return over 2 seconds, letting the long head stretch at the top.",
  ],
  breathing: "Exhale on the press, inhale on the return.",
  red_flags: [
    "Elbows flaring out — moves work to the chest/anterior delt.",
    "Using the lats to drive the bar down.",
    "Half reps that never give the long head a stretch.",
  ],
  animation: "extension",
};

const LATERAL_RAISE: TechniqueGuide = {
  setup: [
    "Stand tall, slight forward lean (3–5°), elbows slightly bent and fixed.",
    "Dumbbells at the sides, palms facing in.",
  ],
  execution: [
    "Lead with the elbows, raising the weights out and up to shoulder height.",
    "Pour the water — tilt the pinky slightly up at the top for max side-delt engagement.",
    "Lower over 3 seconds to the start.",
  ],
  breathing: "Exhale on the raise, inhale on the return.",
  red_flags: [
    "Going above shoulder height — shifts work to upper traps.",
    "Locking the elbow straight — adds wrist/elbow stress.",
    "Using momentum from the hips.",
  ],
  animation: "raise",
};

const FLY: TechniqueGuide = {
  setup: [
    "Sit/lay with chest tall, shoulders down and back.",
    "Soft bend in the elbows that does not change during the rep.",
    "Cables or DBs positioned to line up with mid-chest.",
  ],
  execution: [
    "Hug a tree: bring the handles together in a wide arc, focus on the inner-chest contraction.",
    "Pause at peak contraction, one count.",
    "Open up slowly, ending in a deep stretch with chest cavity open.",
  ],
  breathing: "Exhale on the squeeze, inhale on the stretch.",
  red_flags: [
    "Bending and straightening the elbow — turns it into a press.",
    "Letting shoulders roll forward in the stretch.",
    "Going too heavy and losing the arc.",
  ],
  animation: "fly",
};

const ISOMETRIC: TechniqueGuide = {
  setup: [
    "Brace 360°, ribcage stacked over the pelvis, neutral neck.",
    "Set elbows / hands per the variation (forearms / palms).",
  ],
  execution: [
    "Hold the position with maximum tension — no sagging, no piking.",
    "Breathe shallowly into the ribs.",
    "Hold for prescribed time, rest, repeat.",
  ],
  breathing: "Steady nasal breathing throughout; do not breath-hold.",
  red_flags: [
    "Hips dropping into lumbar extension.",
    "Holding breath and turning red — tension cap exceeded.",
    "Reaching time goal at the cost of position.",
  ],
  animation: "isometric",
};

// ---- Specific overrides ---------------------------------------------------

const SPECIFIC: Record<string, TechniqueGuide> = {
  barbell_bench_press: {
    setup: [
      "Lie supine, eyes under the bar, feet flat and planted hard into the floor.",
      "Pull shoulder blades down and back into the bench, create a slight upper-back arch.",
      "Grip ~1.5× shoulder width, wrists straight, bar in the heel of the palm.",
    ],
    execution: [
      "Unrack and let the bar settle directly over the shoulders.",
      "Lower under control to the lower sternum/nipple line, elbows ~75°.",
      "Drive feet into the floor and press up and slightly back to lockout above the shoulders.",
    ],
    breathing: "Big breath at the top before each rep, hold during descent + press, exhale at lockout.",
    red_flags: [
      "Bar drifting toward the neck on the descent.",
      "Butt rising off the bench (commonly disqualifying form break).",
      "Bouncing the bar off the chest.",
    ],
    animation: "chest_press",
  },
  machine_chest_press: PRESS,
  incline_barbell_press: PRESS,
  dumbbell_bench_press: PRESS,
  incline_dumbbell_press: PRESS,
  overhead_press: OVERHEAD_PRESS,
  dumbbell_shoulder_press: OVERHEAD_PRESS,
  back_squat: SQUAT,
  barbell_back_squat: SQUAT,
  front_squat: SQUAT,
  deadlift: DEADLIFT,
  conventional_deadlift: DEADLIFT,
  romanian_deadlift: HINGE_RDL,
  hip_thrust: HINGE_RDL,
  barbell_row: ROW,
  pendlay_row: ROW,
  seated_row: ROW,
  lat_pulldown: PULLDOWN,
  pull_up: PULLDOWN,
  chin_up: PULLDOWN,
  barbell_curl: CURL,
  dumbbell_curl: CURL,
  hammer_curl: CURL,
  triceps_pushdown: EXTENSION,
  skull_crusher: EXTENSION,
  lateral_raise: LATERAL_RAISE,
  rear_delt_fly: LATERAL_RAISE,
  cable_fly: FLY,
  pec_deck: FLY,
  plank: ISOMETRIC,
};

// Movement pattern fallback for any exercise we haven't specifically annotated.
function patternFallback(id: string, name: string): TechniqueGuide {
  const lower = (id + " " + name).toLowerCase();
  if (/curl/.test(lower)) return CURL;
  if (/extension|pushdown|skull/.test(lower)) return EXTENSION;
  if (/squat|leg press|lunge/.test(lower)) return SQUAT;
  if (/deadlift|rdl/.test(lower)) return DEADLIFT;
  if (/hip thrust|glute bridge|hinge/.test(lower)) return HINGE_RDL;
  if (/row/.test(lower)) return ROW;
  if (/pulldown|pull[\s_-]?up|chin/.test(lower)) return PULLDOWN;
  if (/overhead|shoulder press|ohp/.test(lower)) return OVERHEAD_PRESS;
  if (/press|bench/.test(lower)) return PRESS;
  if (/fly|crossover|pec deck/.test(lower)) return FLY;
  if (/raise|lateral/.test(lower)) return LATERAL_RAISE;
  if (/plank|hold|isometric|bridge/.test(lower)) return ISOMETRIC;
  return PRESS;
}

export function getTechnique(exerciseId: string, exerciseName = ""): TechniqueGuide {
  return SPECIFIC[exerciseId] ?? patternFallback(exerciseId, exerciseName);
}
