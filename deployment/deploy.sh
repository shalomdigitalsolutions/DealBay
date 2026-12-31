#!/usr/bin/env bash
# DealBay India — Initial / Controlled Deployment Script for Hostinger VPS (Docker Compose mode)
# Validates env file, renders Nginx domain placeholders, builds & starts stack, runs non-destructive migrations.
# Does NOT print secrets, delete databases, or overwrite existing media/backups.
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/dealbay}"
ENV_FILE="${APP_ROOT}/deployment/.env.production"
COMPOSE_FILE="${APP_ROOT}/deployment/docker-compose.production.yml"

if [ ! -f "${ENV_FILE}" ]; then
  echo "ERROR: Missing ${ENV_FILE}. Copy .env.production.example and populate all real values first." >&2
  exit 1
fi

command -v docker >/dev/null 2>&1 || { echo "ERROR: Docker is not installed." >&2; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "ERROR: Docker Compose v2 is required." >&2; exit 1; }

# Load non-secret domain placeholders safely without echoing values
set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

for var in FRONTEND_DOMAIN API_DOMAIN DJANGO_SECRET_KEY DB_NAME DB_USER DB_PASSWORD MYSQL_ROOT_PASSWORD REDIS_PASSWORD; do
  val="${!var:-}"
  if [ -z "${val}" ] || [[ "${val}" == *"<"* ]]; then
    echo "ERROR: Required variable ${var} is missing or still contains a template placeholder." >&2
    exit 1
  fi
done

if [ "${DJANGO_DEBUG:-False}" != "False" ]; then
  echo "ERROR: Refusing production deploy while DJANGO_DEBUG is not 'False'." >&2
  exit 1
fi

echo "[1/5] Rendering Nginx config for ${FRONTEND_DOMAIN} and ${API_DOMAIN} ..."
sed -e "s/__FRONTEND_DOMAIN__/${FRONTEND_DOMAIN}/g" -e "s/__API_DOMAIN__/${API_DOMAIN}/g" \
  "${APP_ROOT}/deployment/nginx/dealbay.conf" > "${APP_ROOT}/deployment/nginx/dealbay.rendered.conf"

if [ ! -f "/etc/letsencrypt/live/${FRONTEND_DOMAIN}/fullchain.pem" ]; then
  echo "WARNING: TLS cert not found at /etc/letsencrypt/live/${FRONTEND_DOMAIN}/fullchain.pem."
  echo "         Complete SSL bootstrap (see deployment/README_HOSTINGER.md) before starting Nginx TLS."
fi

echo "[2/5] Validating Docker Compose config ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" config >/dev/null

echo "[3/5] Building and starting services (MySQL, Redis, Django, Celery, Next.js, Nginx) ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" up -d --build mysql redis backend

echo "[4/5] Running safe non-destructive Django migrations ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T backend python manage.py check
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T backend python manage.py migrate --noinput

echo "[5/5] Starting Celery worker, Celery beat, Frontend, and Nginx ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" up -d

echo "[OK] Deployment finished. Run: bash ${APP_ROOT}/deployment/health_check.sh"
