#!/usr/bin/env bash
# Weekly automated restore-verification script against an isolated temporary database
set -euo pipefail

DUMP_FILE="${1:?Usage: $0 /path/to/dealbay-mysql-YYYYMMDD-HHMMSS.sql.gz}"
COMPOSE_FILE="${COMPOSE_FILE:-}"
MYSQL_SERVICE="${MYSQL_SERVICE:-mysql}"
VERIFY_DB="dealbay_restore_verify_$(date +%s)"

if [ -f "${DUMP_FILE}.sha256" ]; then
  sha256sum -c "${DUMP_FILE}.sha256"
fi

gzip -t "${DUMP_FILE}"

run_mysql() {
  if [ -n "${COMPOSE_FILE}" ]; then
    docker compose -f "${COMPOSE_FILE}" exec -T "${MYSQL_SERVICE}" \
      env MYSQL_PWD="${MYSQL_PWD:?MYSQL_PWD required}" mysql -u "${DB_USER:?DB_USER required}" "$@"
  else
    mysql -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" -u "${DB_USER:?DB_USER required}" "$@"
  fi
}

run_mysql -e "CREATE DATABASE \`${VERIFY_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
trap 'run_mysql -e "DROP DATABASE IF EXISTS \`${VERIFY_DB}\`;"' EXIT
gunzip -c "${DUMP_FILE}" | run_mysql "${VERIFY_DB}"
run_mysql "${VERIFY_DB}" -N \
  -e "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='${VERIFY_DB}' AND table_name IN ('users','classified_ads','products','payments','orders','admins');"

echo "[OK] Restore verification passed for ${DUMP_FILE}"
