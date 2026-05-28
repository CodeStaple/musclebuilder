export const ANATOMY_URL =
  process.env.NEXT_PUBLIC_ANATOMY_URL ?? "/anatomy/anatomy.draco.glb";

let assetAvailable: boolean | null = null;

/** HEAD-check whether the anatomy GLB exists (cached for session) */
export async function checkAnatomyAssetAvailable(): Promise<boolean> {
  if (assetAvailable !== null) return assetAvailable;
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch(ANATOMY_URL, { method: "HEAD" });
    assetAvailable = res.ok;
  } catch {
    assetAvailable = false;
  }
  return assetAvailable;
}

export function resetAnatomyAssetCache() {
  assetAvailable = null;
}
