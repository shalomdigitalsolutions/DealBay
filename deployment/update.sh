#!/usr/bin/env bash
# DealBay India — Safe Zero-Data-Loss Update Script (Always backs up MySQL before migrating!)
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/dealbay}"
ENV_FILE="${APP_ROOT}/deployment/.env.production"
COMPOSE_FILE="${APP_ROOT}/deployment/docker-compose.production.yml"

echo "[1/6] Taking mandatory pre-upgrade MySQL backup ..."
bash "${APP_ROOT}/deployment/backup.sh"

echo "[2/6] Pulling latest application code (fast-forward only) ..."
cd "${APP_ROOT}"
git fetch --all --prune
git pull --ff-only

echo "[3/6] Rebuilding backend and frontend images ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" build backend frontend

echo "[4/6] Running Django check and non-destructive migrations ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" run --rm backend python manage.py check
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" run --rm backend python manage.py migrate --noinput

echo "[5/6] Rolling restart of app containers ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" up -d

echo "[6/6] Running post-update health checks ..."
sleep 5
bash "${APP_ROOT}/deployment/health_check.sh"
echo "[OK] Update completed safely."
