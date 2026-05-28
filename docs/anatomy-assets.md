# Anatomy 3D assets

MuscleBuilder loads a GLB anatomy model for the BioDigital-style **Anatomy Arena**. Assets are **not committed** — fetched automatically on `make dev`, `direnv allow`, or Docker web build.

## Quick start

```bash
make anatomy.ensure   # idempotent: fetch + optimize if missing (also runs via make dev / direnv)
# Or manually:
make anatomy.fetch      # downloads Z-Anatomy body.glb (~8 MB)
make anatomy.optimize   # produces anatomy.draco.glb (~6 MB, per-muscle meshes preserved)
```

Docker full stack (`docker compose build web`) fetches the asset at image build time. For a bind-mounted init:

```bash
docker compose --profile init run --rm anatomy-init
```

Set in `.envrc.local` (optional):

```bash
export NEXT_PUBLIC_ANATOMY_URL="/anatomy/anatomy.draco.glb"
```

## Recommended source: Z-Anatomy (via body-anatomy-3d-viewer)

- **Site:** https://www.z-anatomy.com/
- **Default fetch:** `make anatomy.fetch` pulls the browser-optimized GLB from [hpfrei/body-anatomy-3d-viewer](https://github.com/hpfrei/body-anatomy-3d-viewer) (Z-Anatomy derivative, CC-BY-SA 4.0)
- **Custom export:** Export your own GLB from Z-Anatomy Blender template with named meshes (`Pectoralis_major_L`, etc.) and `make anatomy.fetch ANATOMY_URL=/path/to/file.glb`

Derivatives you distribute must respect CC-BY-SA (attribution + share-alike). See [ATTRIBUTIONS.md](../ATTRIBUTIONS.md).

## Mesh naming requirements

The parser in `apps/web/src/features/avatar/lib/muscleMeshMap.ts` maps mesh names to `MuscleId` values. Names should include anatomical terms, e.g.:

| Layer | Example mesh names |
|-------|-------------------|
| Muscle | `Pectoralis_major_clavicular_part_L`, `Biceps_brachii_R` |
| Skin | `Skin`, `Integument`, `Body_skin` |
| Skeleton | `Femur_L`, `Humerus_R`, `Vertebra_L5` |

Tune regexes in `muscleMeshMap.ts` if your export uses different naming.

## Swapping assets

1. Replace `apps/web/public/anatomy/anatomy.glb`
2. Run `make anatomy.optimize`
3. Adjust `MUSCLE_MESH_MAP` if muscle clicks don't highlight correctly
4. Update [ATTRIBUTIONS.md](../ATTRIBUTIONS.md) with author + license

## Fallback

If no GLB is present or loading fails, the dashboard uses the **procedural humanoid** (`AnatomyHumanoid.tsx`) with full HUD interactivity.
