"use client";

import { CoachBuilder } from "./CoachBuilder";

export interface CoachAvatarFallbackProps {
  getLevel: () => number;
  getViseme: () => string;
}

/**
 * Procedural coach used when no rigged GLB avatar is available: a muscular
 * bodybuilder bust whose face reacts to the coach's speech. Swap in a real
 * ARKit/Oculus-viseme GLB via `NEXT_PUBLIC_COACH_AVATAR_URL` / `make coach.fetch`
 * for higher fidelity.
 */
export function CoachAvatarFallback({ getLevel, getViseme }: CoachAvatarFallbackProps) {
  return <CoachBuilder getLevel={getLevel} getViseme={getViseme} />;
}
