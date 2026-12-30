#!/usr/bin/env bash
# Quick post-deploy smoke verification for DealBay Ubuntu staging
set -euo pipefail

WEB_URL="${1:-https://staging.dealbay.example.com}"
API_URL="${2:-https://api-staging.dealbay.example.com/api/v1}"

echo "[1/5] Checking HTTPS healthcheck ..."
curl -fsS "${API_URL}/health/" | jq .

echo "[2/5] Checking frontend HTTP status & security headers ..."
curl -sSI "${WEB_URL}/" | grep -iE "HTTP/|strict-transport-security|x-content-type-options|x-frame-options|referrer-policy"

echo "[3/5] Checking classifieds cursor API & phone masking ..."
curl -fsS "${API_URL}/classifieds/ads/?pagination=cursor&page_size=2" | jq '{count, has_more, first_phone: .results[0].seller_phone}'

echo "[4/5] Checking global search includes classifieds ..."
curl -fsS "${API_URL}/search/?q=sofa&module=classifieds" | jq '{classifieds_count: (.results.classifieds | length)}'

echo "[5/5] Confirming unauthorized admin overview is blocked (expect 401) ..."
CODE="$(curl -s -o /dev/null -w '%{http_code}' "${API_URL}/admin-portal/super-admin/overview/")"
test "${CODE}" = "401" && echo "[OK] Admin overview returned 401 for guest" || (echo "[FAIL] Expected 401, got ${CODE}" && exit 1)

echo "[OK] Staging smoke checks passed."
