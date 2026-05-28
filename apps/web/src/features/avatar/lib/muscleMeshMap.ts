import type { MuscleId } from "../model/muscles";

export interface MeshExtras {
  type?: string;
  name?: string;
  nameDetail?: string;
}

/** Match mesh / node names (case-insensitive) to MuscleBuilder muscle IDs */
export const MUSCLE_MESH_MAP: Record<MuscleId, RegExp[]> = {
  pectoralis_upper: [
    /clavicular.*pectoralis/i,
    /pectoralis.*clavicular/i,
    /pectoralis_major.*clavicular/i,
    /pec.*upper/i,
  ],
  pectoralis_lower: [
    /sternocostal.*pectoralis/i,
    /pectoralis.*sternocostal/i,
    /abdominal part of pectoralis/i,
    /pectoralis_major.*sternal/i,
    /pectoralis major.*sternal/i,
    /pec.*lower/i,
  ],
  anterior_deltoid: [
    /clavicular part of deltoid/i,
    /deltoid.*clavicular/i,
    /anterior.*deltoid/i,
    /deltoideus.*front/i,
  ],
  lateral_deltoid: [
    /acromial part of deltoid/i,
    /deltoid.*acromial/i,
    /deltoid.*lateral/i,
    /lateral.*deltoid/i,
    /middle.*deltoid/i,
  ],
  posterior_deltoid: [
    /scapular spinal part of deltoid/i,
    /deltoid.*spinal/i,
    /deltoid.*posterior/i,
    /posterior.*deltoid/i,
  ],
  biceps_brachii: [/biceps brachii/i, /biceps_brachii/i, /head of biceps brachii/i],
  triceps_brachii: [/triceps brachii/i, /triceps_brachii/i, /head of triceps brachii/i],
  forearm_flexors: [/flexor.*carpi/i, /forearm.*flexor/i, /flexor.*forearm/i, /palmaris/i, /flexor digitorum/i],
  rectus_abdominis_upper: [/rectus abdominis.*upper/i, /upper.*rectus/i, /rectus_abdominis.*upper/i],
  rectus_abdominis_lower: [/rectus abdominis.*lower/i, /lower.*rectus/i, /rectus_abdominis.*lower/i, /^rectus abdominis muscle/i],
  obliques: [/external oblique/i, /internal oblique/i, /obliquus/i, /oblique muscle/i],
  trapezius: [/trapezius/i, /trapez/i],
  latissimus_dorsi: [/latissimus dorsi/i, /latissimus/i, /\blats\b/i],
  erector_spinae: [/iliocostalis/i, /longissimus/i, /spinalis/i, /erector spinae/i, /erector/i],
  rhomboids: [/rhomboid major/i, /rhomboid minor/i, /rhomboid/i],
  gluteus_maximus: [/gluteus maximus/i, /gluteus_maximus/i, /gluteus.*max/i],
  quadriceps_rectus_femoris: [/rectus femoris/i, /rectus_femoris/i, /quadriceps.*rectus/i],
  quadriceps_vastus_lateralis: [/vastus lateralis/i, /vastus_lateralis/i, /vastus.*lat/i],
  hamstrings: [/hamstring/i, /biceps femoris/i, /semitendinosus/i, /semimembranosus/i],
  adductors: [/adductor longus/i, /adductor brevis/i, /adductor magnus/i, /gracilis/i, /pectineus/i],
  gastrocnemius: [/gastrocnemius/i, /gastro/i],
  soleus: [/soleus/i],
};

export const SKIN_REGEX = /(skin|epidermis|integument|dermis|body_surface)/i;

export const SKELETON_REGEX =
  /(bone|skeleton|skull|cranium|femur|tibia|fibula|humerus|radius|ulna|rib|vertebra|pelvis|scapula|sternum|clavicle|patella|mandible|sacrum|coccyx|calcaneus|talus|metacarpal|metatarsal|phalanx|carpal|tarsal|os_|_bone)/i;

/** Match facial / cranial meshes so we can hide them behind a drone helmet.
 *  Keep this tight — avoid generic words like "head" (matches "head of biceps") or "face". */
export const HEAD_REGEX =
  /(skull|cranium|cranial|frontal bone|occipital bone|parietal bone|sphenoid bone|temporal bone|ethmoid|mandible|maxilla|zygomatic bone|nasal bone|nasal cartilage|nostril|lacrimal bone|vomer|hyoid bone|eyeball|cornea|iris|sclera|retina|lens of eye|optic nerve|eye lid|eyelid|eyebrow|tear duct|tongue|teeth|incisor|canine tooth|molar|gingiva|palate|uvula|pharynx|larynx|epiglottis|vocal fold|tonsil|salivary gland|parotid|brain|cerebrum|cerebellum|brainstem|medulla|pons|thalamus|hypothalamus|pituitary|hippocampus|orbicularis oculi|orbicularis oris|zygomaticus|masseter|temporalis|buccinator|risorius|frontalis|occipitalis|levator labii|levator anguli|depressor anguli|depressor labii|mentalis|nasalis|procerus|corrugator|auricularis|stylohyoid|digastric|mylohyoid|geniohyoid|hyoglossus|genioglossus|styloglossus|palatoglossus|upper lip|lower lip|head of mandible)/i;

export const MUSCLE_LAYER_REGEX =
  /( muscle$|muscular|myo|brachii|deltoid|pectoralis|quadriceps|hamstring|gluteus|trapezius|latissimus|gastrocnemius|soleus|oblique|abdominis|adductor|flexor|triceps|biceps|rhomboid|erector|vastus|rectus femoris)/i;

function labelText(meshName: string, extras?: MeshExtras): string {
  return [meshName, extras?.nameDetail, extras?.name].filter(Boolean).join(" ").toLowerCase();
}

export function matchMuscleId(meshName: string, extras?: MeshExtras): MuscleId | null {
  const name = labelText(meshName, extras);
  for (const [id, patterns] of Object.entries(MUSCLE_MESH_MAP) as [MuscleId, RegExp[]][]) {
    if (patterns.some((re) => re.test(name))) return id;
  }
  return null;
}

export function classifyMeshName(name: string, extras?: MeshExtras): "skin" | "skeleton" | "muscle" | "other" {
  const type = extras?.type?.toLowerCase();
  if (type === "skin") return "skin";
  if (type === "muscle") return "muscle";
  if (type === "bone" || type === "skeleton") return "skeleton";

  const n = labelText(name, extras);
  if (SKIN_REGEX.test(n)) return "skin";
  if (SKELETON_REGEX.test(n)) return "skeleton";
  if (matchMuscleId(name, extras) || MUSCLE_LAYER_REGEX.test(n)) return "muscle";
  return "other";
}
