# Attributions

## 3D Anatomy Model

**Primary (Anatomy Arena v2):** [Z-Anatomy](https://www.z-anatomy.com/) muscle / skeleton layers, via the browser-optimized [body-anatomy-3d-viewer](https://github.com/hpfrei/body-anatomy-3d-viewer) derivative.

- **License:** CC-BY-SA 4.0
- **Usage:** `make anatomy.fetch && make anatomy.optimize` → `apps/web/public/anatomy/anatomy.draco.glb`
- **Attribution:** "Anatomy model derived from Z-Anatomy (https://www.z-anatomy.com/) and body-anatomy-3d-viewer (https://github.com/hpfrei/body-anatomy-3d-viewer), CC-BY-SA 4.0"
- **Mesh map:** `apps/web/src/features/avatar/lib/muscleMeshMap.ts`

See [docs/anatomy-assets.md](docs/anatomy-assets.md) for export and swap instructions.

If no asset is loaded, the app falls back to a procedural humanoid.

## Workout Avatar

Default rigged humanoid: CC0 placeholder. Animation clips from Quaternius or Mixamo (user-supplied). Place at `apps/web/public/avatars/workout.glb`.

## Technogym

"Technogym" is a registered trademark. Equipment catalog uses generic line drawings and publicly documented model names for descriptive purposes. Replace images with licensed assets for production.

## Science citations

Recovery facts cite peer-reviewed sources listed in `apps/api/src/musclebuilder/seeds/recovery_facts.json`.

## USDA FoodData Central

Nutrition search powered by [USDA FoodData Central](https://fdc.nal.usda.gov/) (public domain).

## AI

Chat powered by Groq `openai/gpt-oss-120b`. Food vision via `meta-llama/llama-4-scout-17b-16e-instruct`.
