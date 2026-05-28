#!/usr/bin/env bash
# Idempotent: fetch + optimize anatomy GLB if anatomy.draco.glb is missing.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ANATOMY_DIR="${ANATOMY_DIR:-$ROOT/apps/web/public/anatomy}"
ANATOMY_RAW="${ANATOMY_RAW:-$ANATOMY_DIR/anatomy.glb}"
ANATOMY_OUT="${ANATOMY_OUT:-$ANATOMY_DIR/anatomy.draco.glb}"
ANATOMY_URL="${ANATOMY_URL:-https://raw.githubusercontent.com/hpfrei/body-anatomy-3d-viewer/main/public/body.glb}"

mkdir -p "$ANATOMY_DIR"

if [ -f "$ANATOMY_OUT" ]; then
  exit 0
fi

if [ ! -f "$ANATOMY_RAW" ]; then
  echo "==> Fetching anatomy model..."
  curl -fsSL "$ANATOMY_URL" -o "$ANATOMY_RAW"
fi

echo "==> Optimizing anatomy model -> $(basename "$ANATOMY_OUT")..."
cd "$ROOT"
pnpm --filter @musclebuilder/web exec gltf-transform optimize \
  "$ANATOMY_RAW" "$ANATOMY_OUT" \
  --join false --flatten false --instance false --compress draco

echo "==> Anatomy asset ready: $ANATOMY_OUT"
