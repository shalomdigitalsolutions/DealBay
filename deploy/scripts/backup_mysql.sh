#!/usr/bin/env bash
# Automated MySQL 8 backup for DealBay India (cron: 0 2 * * *)
# Requires MYSQL_PWD, DB_HOST, DB_PORT, DB_USER, DB_NAME in environment (or ~/.my.cnf)
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/dealbay}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
COMPOSE_FILE="${COMPOSE_FILE:-}"
MYSQL_SERVICE="${MYSQL_SERVICE:-mysql}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/dealbay-mysql-${STAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

if [ -n "${COMPOSE_FILE}" ]; then
  docker compose -f "${COMPOSE_FILE}" exec -T "${MYSQL_SERVICE}" \
    env MYSQL_PWD="${MYSQL_PWD:?MYSQL_PWD required}" mysqldump \
      --single-transaction \
      --routines \
      --triggers \
      --set-gtid-purged=OFF \
      -u "${DB_USER:?DB_USER required}" \
      "${DB_NAME:?DB_NAME required}" | gzip -9 > "${OUT_FILE}"
else
  mysqldump \
    --single-transaction \
    --routines \
    --triggers \
    --set-gtid-purged=OFF \
    -h "${DB_HOST:-127.0.0.1}" \
    -P "${DB_PORT:-3306}" \
    -u "${DB_USER:?DB_USER required}" \
    "${DB_NAME:?DB_NAME required}" | gzip -9 > "${OUT_FILE}"
fi

# Verify gzip stream integrity immediately
gzip -t "${OUT_FILE}"
sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -name "dealbay-mysql-*.sql.gz*" -mtime "+${RETENTION_DAYS}" -delete

echo "[OK] Backup verified: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
