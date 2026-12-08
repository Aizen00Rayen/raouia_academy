#!/bin/bash
# Raouia Academy — plain VPS deployment (Ubuntu/Debian), for servers without Dokploy.
# With Dokploy, create a "Compose" app pointing at this repository instead and
# set the same variables in its Environment tab (see docs/LAUNCH_CHECKLIST.md).
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/raouia-academy}"
REPO_URL="${REPO_URL:-https://github.com/Aizen00Rayen/raouia_academy.git}"
BRANCH="${BRANCH:-main}"
# Licensed Arabic font (not in git): kept here, outside the checkout, and copied
# into the build on every deploy. Upload the five .woff2 files once.
FONT_DIR="${FONT_DIR:-/opt/raouia-academy-assets/fonts/tajarib}"
SITE_DOMAIN="${SITE_DOMAIN:-academy.raouia.makeup}"
# The sales page (funnel) host: funnel.<parent domain> unless set.
FUNNEL_DOMAIN="${FUNNEL_DOMAIN:-funnel.${SITE_DOMAIN#*.}}"

echo "======================================="
echo "  Raouia Academy - VPS deployment"
echo "======================================="

# ── 1. Docker ────────────────────────────────────────────────────────────────
echo "[1/5] Checking Docker..."
apt-get update -qq
apt-get install -y -qq curl git ca-certificates openssl
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi
docker compose version >/dev/null 2>&1 || apt-get install -y -qq docker-compose-plugin
# The compose file joins the external network Dokploy/Traefik use. On a server
# without Dokploy we create it and run our own Traefik (docker-compose.standalone.yml).
COMPOSE=(docker compose)
if docker network inspect dokploy-network >/dev/null 2>&1; then
  echo "  → dokploy-network found: Dokploy's Traefik will route the domain"
else
  docker network create dokploy-network
  COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.standalone.yml)
  echo "  → No Dokploy: Traefik + Let's Encrypt will run from docker-compose.standalone.yml"
fi

# ── 2. Code ──────────────────────────────────────────────────────────────────
echo "[2/5] Getting the code into $APP_DIR ($BRANCH)..."
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --quiet origin "$BRANCH"
  git -C "$APP_DIR" checkout --quiet "$BRANCH"
  git -C "$APP_DIR" pull --quiet --ff-only origin "$BRANCH"
else
  git clone --quiet --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"

# ── 3. .env (created once with fresh secrets; never committed) ───────────────
echo "[3/5] Checking .env..."
if [ ! -f .env ]; then
  umask 077
  cat > .env <<ENVEOF
DB_NAME=raouia_db
DB_USER=raouia_user
DB_PASSWORD=$(openssl rand -base64 36 | tr -d '/+=\n' | cut -c1-40)
SECRET_KEY=$(openssl rand -base64 72 | tr -d '/+=\n' | cut -c1-80)
SITE_DOMAIN=${SITE_DOMAIN}
FUNNEL_DOMAIN=${FUNNEL_DOMAIN}
BRAND_NAME=Raouia Academy
# Hard-to-guess Django admin path (the React admin is at /admin-dashboard).
DJANGO_ADMIN_URL=ra-admin-$(openssl rand -hex 6)/
# Fill these in before launch (see docs/LAUNCH_CHECKLIST.md):
EMAIL_HOST=
EMAIL_PORT=587
EMAIL_HOST_USER=
EMAIL_HOST_PASSWORD=
EMAIL_USE_TLS=True
DEFAULT_FROM_EMAIL=Raouia Academy <no-reply@${SITE_DOMAIN}>
MAX_ACTIVE_SESSIONS=2
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
VITE_GOOGLE_CLIENT_ID=
VITE_META_PIXEL_ID=
# Only without Dokploy: e-mail for the Let's Encrypt account.
ACME_EMAIL=
ENVEOF
  echo "  → .env created with random DB password and SECRET_KEY. Fill in e-mail (and Google / Pixel if used)."
else
  echo "  → Existing .env kept"
fi
chmod 600 .env

# ── 4. Build and start ───────────────────────────────────────────────────────
mkdir -p "$FONT_DIR"
if ls "$FONT_DIR"/tajarib-taweel-*.woff2 >/dev/null 2>&1; then
  mkdir -p frontend/public/fonts/tajarib
  cp "$FONT_DIR"/tajarib-taweel-*.woff2 frontend/public/fonts/tajarib/
  echo "  → Arabic font (Tajarib Taweel) copied into the build"
else
  echo "  → WARNING: no Tajarib Taweel files in $FONT_DIR: the site will use the fallback Arabic fonts"
fi
echo "[4/5] Building and starting the containers..."
"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d

# ── 5. Health ────────────────────────────────────────────────────────────────
echo "[5/5] Waiting for the backend..."
for i in $(seq 1 30); do
  if "${COMPOSE[@]}" exec -T backend python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health/', timeout=4).status == 200 else 1)" 2>/dev/null; then
    echo "  → Backend is healthy"
    break
  fi
  sleep 5
done
"${COMPOSE[@]}" ps

cat <<EOF

=======================================
  Deployed. Next steps (docs/LAUNCH_CHECKLIST.md):
=======================================
  1. First accounts and the course shell:
       docker compose exec backend python manage.py bootstrap_academy
  2. HTTPS: Traefik issues the certificate once DNS for
     ${SITE_DOMAIN} and ${FUNNEL_DOMAIN} point to this server (without Dokploy, set ACME_EMAIL first).
  3. Logs:  docker compose logs -f backend frontend
EOF
