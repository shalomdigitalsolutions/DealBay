#!/usr/bin/env bash
# DealBay India — Safe Timestamped MySQL + Media Backup Script
# Never overwrites existing backups or deletes database tables. Never prints passwords.
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/dealbay}"
ENV_FILE="${APP_ROOT}/deployment/.env.production"
COMPOSE_FILE="${APP_ROOT}/deployment/docker-compose.production.yml"
BACKUP_DIR="${BACKUP_DIR:-${APP_ROOT}/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
DB_OUT="${BACKUP_DIR}/dealbay-mysql-${STAMP}.sql.gz"
MEDIA_OUT="${BACKUP_DIR}/dealbay-media-${STAMP}.tar.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

if [ ! -f "${ENV_FILE}" ]; then
  echo "ERROR: Missing ${ENV_FILE}" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

echo "[1/3] Dumping MySQL database '${DB_NAME}' (--single-transaction, utf8mb4 safe) ..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T mysql \
  env MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysqldump \
    --single-transaction \
    --routines \
    --triggers \
    --default-character-set=utf8mb4 \
    --set-gtid-purged=OFF \
    -u root "${DB_NAME}" | gzip -9 > "${DB_OUT}"

gzip -t "${DB_OUT}"
sha256sum "${DB_OUT}" > "${DB_OUT}.sha256"

echo "[2/3] Backing up persistent media uploads ..."
if [ -d "${APP_ROOT}/backend/media" ] && [ "$(ls -A "${APP_ROOT}/backend/media" 2>/dev/null)" ]; then
  tar -czf "${MEDIA_OUT}" -C "${APP_ROOT}/backend" media
  tar -tzf "${MEDIA_OUT}" >/dev/null
fi

echo "[3/3] Pruning backups older than ${RETENTION_DAYS} days (keeping newer files intact) ..."
find "${BACKUP_DIR}" -maxdepth 1 -name "dealbay-mysql-*.sql.gz*" -mtime "+${RETENTION_DAYS}" -delete
find "${BACKUP_DIR}" -maxdepth 1 -name "dealbay-media-*.tar.gz" -mtime "+${RETENTION_DAYS}" -delete

echo "[OK] Backup complete: ${DB_OUT} ($(du -h "${DB_OUT}" | cut -f1))"
