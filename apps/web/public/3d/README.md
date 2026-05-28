# Mixamo 3D exercise demo assets

Motion-captured exercise animations for the technique-card 3D viewer. Assets are **not** committed by default — download them once from [Mixamo](https://www.mixamo.com) (free Adobe account, commercial use allowed).

## Three modes

The viewer reports one of these per-pattern states:

| State | Trigger | UX |
|-------|---------|----|
| **ready** | `character/default.glb` + matching `animations/<pattern>.glb` both present | Real mo-cap plays |
| **placeholder** (demo) | character present, pattern animation missing, but registry has a `placeholderClipName` from the character's own clips | Generic clip (idle/walk) plays with a yellow "DEMO" badge linking back here |
| **missing** | character GLB missing entirely | Setup card with Mixamo instructions |

The current repo ships a **placeholder-ready** character: `character/default.glb` is the public Mixamo X Bot from the [Three.js examples](https://threejs.org/examples/models/gltf/Xbot.glb), which has built-in `idle` / `walk` / `run` / `agree` clips. You'll see placeholder mode until you drop in real exercise FBX→GLBs.

## Quick start (real animations)

1. Create a free Adobe account and open https://www.mixamo.com
2. (Optional) Download **Y Bot** in T-pose with skin → convert to `character/default.glb` to replace the X Bot
3. Download each animation below (animation-only FBX, applied to the same character as `default.glb`) → convert to `animations/<pattern>.glb`
4. Refresh the equipment or workout technique page — the viewer flips from "demo" to real mo-cap automatically

## Directory layout

```
public/3d/
├── character/
│   └── default.glb          # Y Bot (T-pose, with skin, no animation)
└── animations/
    ├── chest_press.glb
    ├── overhead_press.glb
    ├── row.glb
    ├── pulldown.glb
    ├── squat.glb
    ├── deadlift.glb
    ├── hinge.glb
    ├── curl.glb
    ├── extension.glb
    ├── raise.glb
    ├── fly.glb
    └── isometric.glb
```

## Character (required)

| File | Mixamo character | Download settings |
|------|------------------|-------------------|
| `character/default.glb` | **Y Bot** | T-pose, **With Skin**, no animation |

Use Y Bot for every animation. Mixing X Bot animations onto Y Bot will break playback.

## Animations (one per movement pattern)

| Output file | Mixamo search term | Notes |
|-------------|-------------------|-------|
| `animations/chest_press.glb` | Bench Press | or Push Up |
| `animations/overhead_press.glb` | Shoulder Press | Strength Training Shoulder Press |
| `animations/row.glb` | Cable Row | Standing Row |
| `animations/pulldown.glb` | Pulling | Lat pulldown approximation |
| `animations/squat.glb` | Squats | Goblet Squat |
| `animations/deadlift.glb` | Pick Up Heavy Object | Deadlift if available |
| `animations/hinge.glb` | Picking Up | RDL / hip hinge |
| `animations/curl.glb` | Bicep Curl | |
| `animations/extension.glb` | Triceps Press | |
| `animations/raise.glb` | Lateral Raise | Side Raise |
| `animations/fly.glb` | Hugging | Chest fly approximation |
| `animations/isometric.glb` | Plank | Push Up Hold |

For each animation on Mixamo:

1. Search the term above
2. Click the clip → **Download**
3. Format: **FBX**, **Without Skin** (animation only)
4. Frames per second: **30**
5. Character: **Y Bot** (same as `default.glb`)

## FBX → GLB conversion

### Option A — FBX2glTF (recommended)

```bash
# Install (macOS)
brew install fbx2gltf

# Character (with skin)
fbx2gltf -i YBot.fbx -o apps/web/public/3d/character/default.glb

# Animation (without skin)
fbx2gltf -i BenchPress.fbx -o apps/web/public/3d/animations/chest_press.glb
```

### Option B — Blender

1. File → Import → FBX
2. File → Export → glTF 2.0 (.glb)
3. Enable **Animation** for animation files

### Option C — gltf-transform (already in devDependencies)

```bash
pnpm --filter @musclebuilder/web exec gltf-transform copy input.fbx output.glb
```

## Licensing

Mixamo assets are free for commercial use under [Adobe's Mixamo terms](https://www.adobe.com/legal/terms.html). Add attribution in the project `ATTRIBUTIONS.md` if you ship these assets.

## Smoke test (missing assets)

With **no** GLB files present:

1. Run `pnpm --filter @musclebuilder/web dev`
2. Open `/equipment/tg_sel700_chest_press` (or any equipment detail page with a technique card)
3. Confirm the 3D panel shows **"3D demo asset not yet downloaded"** with a link to this README
4. A faded procedural humanoid should appear behind the setup card

## Smoke test (with assets)

After placing `character/default.glb` and at least `animations/chest_press.glb`:

1. Open `/equipment/tg_sel700_chest_press`
2. Confirm a rigged character plays a looping bench-press animation
3. The procedural Technogym machine animates alongside (lever arms pivot on a sine loop)
4. Play/pause and phase label ("Bottom / Stretch · Mid-rep · Top / Lockout") work
5. Drag to rotate the camera

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| T-pose, no movement | Animation GLB missing or wrong character rig |
| Character explodes / jitters | Animation was exported for a different Mixamo character |
| 404 / setup card always shown | Check file paths match the table above exactly |
| WebGL context lost | Reload the page; reduce browser tabs (separate from anatomy hero) |
