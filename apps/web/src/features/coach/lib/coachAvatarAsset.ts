export const COACH_AVATAR_URL = process.env.NEXT_PUBLIC_COACH_AVATAR_URL ?? "/coach/coach.glb";

let assetAvailable: boolean | null = null;

/** HEAD-check whether the coach GLB exists (cached for session). Mirrors the
 * anatomy asset gate so the feature degrades to a procedural fallback head when
 * no rigged avatar has been fetched. */
export async function checkCoachAssetAvailable(): Promise<boolean> {
  if (assetAvailable !== null) return assetAvailable;
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch(COACH_AVATAR_URL, { method: "HEAD" });
    assetAvailable = res.ok;
  } catch {
    assetAvailable = false;
  }
  return assetAvailable;
}

export function resetCoachAssetCache() {
  assetAvailable = null;
}
