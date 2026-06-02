export type Viseme = "sil" | "PP" | "FF" | "TH" | "DD" | "kk" | "CH" | "SS" | "nn" | "RR" | "aa" | "E" | "I" | "O" | "U";

/** Oculus/RPM viseme morph-target name for a viseme id (used directly when the
 * GLB exposes `viseme_*` morphs). */
export function oculusMorphName(v: Viseme): string {
  return `viseme_${v}`;
}

/**
 * Fallback mapping for GLBs that only carry the ARKit-52 blendshape set (no
 * Oculus visemes): approximate each viseme as a blend of ARKit mouth shapes.
 * Values are target influences in [0,1].
 */
export const VISEME_TO_ARKIT: Record<Viseme, Record<string, number>> = {
  sil: {},
  PP: { mouthClose: 0.5, mouthPressLeft: 0.3, mouthPressRight: 0.3 },
  FF: { mouthFunnel: 0.2, jawOpen: 0.12, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  TH: { jawOpen: 0.18, tongueOut: 0.25 },
  DD: { jawOpen: 0.22, mouthShrugUpper: 0.15 },
  kk: { jawOpen: 0.22 },
  CH: { mouthFunnel: 0.5, jawOpen: 0.22, mouthPucker: 0.2 },
  SS: { jawOpen: 0.1, mouthClose: 0.2, mouthStretchLeft: 0.2, mouthStretchRight: 0.2 },
  nn: { jawOpen: 0.16 },
  RR: { mouthFunnel: 0.3, jawOpen: 0.2, mouthPucker: 0.2 },
  aa: { jawOpen: 0.7 },
  E: { jawOpen: 0.32, mouthStretchLeft: 0.3, mouthStretchRight: 0.3 },
  I: { jawOpen: 0.2, mouthSmileLeft: 0.25, mouthSmileRight: 0.25 },
  O: { jawOpen: 0.42, mouthFunnel: 0.6, mouthPucker: 0.4 },
  U: { jawOpen: 0.2, mouthPucker: 0.7, mouthFunnel: 0.5 },
};

export const ALL_VISEMES: Viseme[] = [
  "sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U",
];
