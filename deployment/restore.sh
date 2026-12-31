#!/usr/bin/env bash
# DealBay India — Safe MySQL Restore Script
# By default restores into a SEPARATE verification DB (never overwrites production unless --target-db is explicit!).
# Usage:
#   bash deployment/restore.sh /var/www/dealbay/backups/dealbay-mysql-YYYYMMDD-HHMMSS.sql.gz
#   bash deployment/restore.sh <dump.sql.gz> --target-db dealbay_restore_test
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/dealbay}"
ENV_FILE="${APP_ROOT}/deployment/.env.production"
COMPOSE_FILE="${APP_ROOT}/deployment/docker-compose.production.yml"

DUMP_FILE="${1:-}"
shift || true
TARGET_DB="dealbay_restore_verify_$(date +%s)"
CONFIRM_PROD="false"

while [ $# -gt 0 ]; do
  case "$1" in
    --target-db) TARGET_DB="${2:?Missing DB name}"; shift 2 ;;
    --i-know-this-replaces-prod) CONFIRM_PROD="true"; shift ;;
    *) echo "ERROR: Unknown argument: $1" >&2; exit 1 ;;
  esac
done

if [ -z "${DUMP_FILE}" ] || [ ! -f "${DUMP_FILE}" ]; then
  echo "ERROR: Dump file not found. Usage: $0 /path/to/dealbay-mysql-YYYYMMDD-HHMMSS.sql.gz [--target-db name]" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

if [ "${TARGET_DB}" = "${DB_NAME}" ] && [ "${CONFIRM_PROD}" != "true" ]; then
  echo "ERROR: Refusing to overwrite active production DB '${DB_NAME}' without --i-know-this-replaces-prod." >&2
  exit 1
fi

if [ -f "${DUMP_FILE}.sha256" ]; then
  echo "[1/4] Verifying SHA-256 checksum ..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

echo "[2/4] Verifying gzip integrity ..."
gzip -t "${DUMP_FILE}"

echo "[3/4] Creating target DB '${TARGET_DB}' (utf8mb4) and restoring ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T mysql \
  env MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysql -u root \
  -e "CREATE DATABASE IF NOT EXISTS \`${TARGET_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

gunzip -c "${DUMP_FILE}" | docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T mysql \
  env MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysql -u root "${TARGET_DB}"

echo "[4/4] Verifying core table row counts ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T mysql \
  env MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysql -u root "${TARGET_DB}" -N \
  -e "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='${TARGET_DB}' AND table_name IN ('users','classified_ads','classified_categories','payments','orders','admins','admin_activity_logs');"

echo "[OK] Restore completed into '${TARGET_DB}'."
