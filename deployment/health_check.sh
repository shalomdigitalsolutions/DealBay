#!/usr/bin/env bash
# DealBay India — Hostinger VPS Health Check Script (works for Docker Compose or live HTTPS URLs)
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/dealbay}"
ENV_FILE="${APP_ROOT}/deployment/.env.production"
COMPOSE_FILE="${APP_ROOT}/deployment/docker-compose.production.yml"

FRONTEND_DOMAIN="${FRONTEND_DOMAIN:-}"
API_DOMAIN="${API_DOMAIN:-}"

if [ -f "${ENV_FILE}" ]; then
  set -a
  # shellcheck disable=SC1090
  source "${ENV_FILE}"
  set +a
fi

echo "=== DealBay Hostinger VPS Health Check ($(date -u '+%Y-%m-%d %H:%M:%S UTC')) ==="

if command -v docker >/dev/null 2>&1 && [ -f "${COMPOSE_FILE}" ]; then
  echo "[1/4] Container status:"
  docker compose -f "${COMPOSE_FILE}" ps
fi

if [ -n "${API_DOMAIN}" ]; then
  echo "[2/4] Backend API readiness (https://${API_DOMAIN}/api/v1/health/):"
  curl -fsS --max-time 10 "https://${API_DOMAIN}/api/v1/health/" | (command -v jq >/dev/null 2>&1 && jq . || cat)
  echo ""
  echo "[3/4] Unauthorized admin guard (expect 401):"
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://${API_DOMAIN}/api/v1/admin-portal/super-admin/overview/")"
  echo "  /api/v1/admin-portal/super-admin/overview/ -> HTTP ${CODE}"
  test "${CODE}" = "401" || { echo "ERROR: Expected 401 on unauthenticated admin overview!" >&2; exit 1; }
fi

if [ -n "${FRONTEND_DOMAIN}" ]; then
  echo "[4/4] Frontend check (https://${FRONTEND_DOMAIN}/):"
  FE_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://${FRONTEND_DOMAIN}/")"
  echo "  https://${FRONTEND_DOMAIN}/ -> HTTP ${FE_CODE}"
  test "${FE_CODE}" = "200" || { echo "ERROR: Frontend returned HTTP ${FE_CODE}!" >&2; exit 1; }
fi

echo "[OK] All health checks passed."
