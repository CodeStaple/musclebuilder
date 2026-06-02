#!/usr/bin/env bash
# Deploy MuscleBuilder to the production VPS via Docker Compose.
#   bash infra/deploy.sh
# Strong DB/MinIO secrets + AUTH0_SECRET are generated once on the server (kept
# stable across deploys); GROQ/SMTP/VAPID/AUTH0 keys are read from .envrc.local each run.
set -euo pipefail

SERVER="${MB_SERVER:-root@95.217.11.74}"
REMOTE="${MB_REMOTE:-/opt/musclebuilder}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Pull optional integration keys from local .envrc.local (gitignored secrets).
if [ -f .envrc.local ]; then set -a; . ./.envrc.local; set +a; fi

echo "==> Syncing project to $SERVER:$REMOTE"
rsync -az --delete \
  --exclude '.git' --exclude '.direnv' --exclude '.env' \
  --exclude 'node_modules' --exclude '**/node_modules' \
  --exclude '**/.next' --exclude 'apps/api/.venv' \
  --exclude '**/__pycache__' --exclude '**/.pytest_cache' \
  ./ "$SERVER:$REMOTE/"

echo "==> Shipping integration keys"
INTEG="$(mktemp)"
cat > "$INTEG" <<EOF
GROQ_API_KEY=${GROQ_API_KEY:-}
SMTP_HOST=${SMTP_HOST:-}
SMTP_PORT=${SMTP_PORT:-587}
SMTP_USER=${SMTP_USER:-}
SMTP_PASSWORD=${SMTP_PASSWORD:-}
SMTP_FROM_EMAIL=${SMTP_FROM_EMAIL:-coach@musclebuilder.io}
VAPID_PUBLIC_KEY=${VAPID_PUBLIC_KEY:-}
VAPID_PRIVATE_KEY=${VAPID_PRIVATE_KEY:-}
AUTH0_DOMAIN=${AUTH0_DOMAIN:-}
AUTH0_AUDIENCE=${AUTH0_AUDIENCE:-}
AUTH0_CLIENT_ID=${AUTH0_CLIENT_ID:-}
AUTH0_CLIENT_SECRET=${AUTH0_CLIENT_SECRET:-}
EOF
scp -q "$INTEG" "$SERVER:$REMOTE/.integ.env"
rm -f "$INTEG"

echo "==> Generating .env (first run) and bringing the stack up"
ssh "$SERVER" REMOTE="$REMOTE" bash -s <<'REMOTE_EOF'
set -euo pipefail
cd "$REMOTE"

# First run: generate strong secrets (kept stable across deploys).
if [ ! -f .env ]; then
  PG="$(openssl rand -hex 24)"
  cat > .env <<ENV
POSTGRES_PASSWORD=$PG
DATABASE_URL=postgresql+asyncpg://musclebuilder:$PG@postgres:5432/musclebuilder
REDIS_URL=redis://redis:6379/0
S3_ENDPOINT=http://minio:9000
S3_BUCKET=musclebuilder
S3_ACCESS_KEY=$(openssl rand -hex 12)
S3_SECRET_KEY=$(openssl rand -hex 24)
AUTH0_SECRET=$(openssl rand -hex 32)
ENV
  chmod 600 .env
fi

# Ensure the Auth0 session key exists (covers servers provisioned before Auth0).
if ! grep -q '^AUTH0_SECRET=' .env; then
  echo "AUTH0_SECRET=$(openssl rand -hex 32)" >> .env
fi

# Every run: refresh the non-secret public vars + integration keys (strip then re-add).
PUBLIC_KEYS='CORS_ORIGINS|PUBLIC_APP_URL|PUBLIC_API_URL|NEXT_PUBLIC_API_URL|LOG_LEVEL|APP_BASE_URL'
INTEG_KEYS='GROQ_API_KEY|SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASSWORD|SMTP_FROM_EMAIL|VAPID_PUBLIC_KEY|VAPID_PRIVATE_KEY|AUTH0_DOMAIN|AUTH0_AUDIENCE|AUTH0_CLIENT_ID|AUTH0_CLIENT_SECRET'
grep -vE "^(${PUBLIC_KEYS}|${INTEG_KEYS})=" .env > .env.next || true
cat >> .env.next <<PUB
CORS_ORIGINS=https://app.musclebuilder.io
PUBLIC_APP_URL=https://app.musclebuilder.io
PUBLIC_API_URL=https://app.musclebuilder.io/api
NEXT_PUBLIC_API_URL=/api
APP_BASE_URL=https://app.musclebuilder.io
LOG_LEVEL=info
PUB
[ -f .integ.env ] && cat .integ.env >> .env.next
mv .env.next .env
chmod 600 .env
rm -f .integ.env

docker compose -f infra/docker-compose.prod.yml --env-file .env up -d --build
# Reload Caddy in case only the bind-mounted Caddyfile changed (no container churn).
docker compose -f infra/docker-compose.prod.yml --env-file .env restart caddy
docker compose -f infra/docker-compose.prod.yml --env-file .env ps
REMOTE_EOF

echo "==> Done. https://musclebuilder.io  +  https://app.musclebuilder.io"
