# DealBay India — Production Monitoring, Alerting & Rollback Runbook

## 1. Uptime & Health Checks
- **API Readiness:** `GET https://api.dealbay.example.com/api/v1/health/` (interval: `30s`, timeout: `5s`)
  - `200 { "status": "ok", "database": "connected", "cache": "connected" }` -> Healthy
  - `200 { "status": "degraded", "database": "connected", "cache": "degraded" }` -> Alert (Redis outage; API still serves reads via DB fallback)
  - `503 { "status": "error", "database": "unreachable" }` -> Critical page
- **Frontend:** `GET https://dealbay.example.com/` (interval: `30s`, expect `200`)
- **Recommended tools:** Uptime Kuma / Better Stack / Checkly with email + SMS/Slack alerts.

## 2. Error Tracking & Structured Logs
- Backend emits timestamped logs to `stdout`/`stderr` (`django.request`, `django_redis`, `dealbay`, `celery`).
- Ship container logs via Grafana Loki, Datadog, or CloudWatch.
- Optional Sentry integration: install `sentry-sdk` and initialize in `config/settings.py` only when `SENTRY_DSN` is set (zero code changes if not used).

## 3. Server & Database Monitoring Thresholds
| Metric | Warning | Critical | Source |
| :--- | :---: | :---: | :--- |
| CPU usage (sustained 5m) | `> 70%` | `> 85%` | Node Exporter / host metrics |
| RAM usage | `> 80%` | `> 90%` | Node Exporter |
| Disk free space | `< 25%` | `< 15%` | Node Exporter |
| API p95 latency | `> 300 ms` | `> 800 ms` | Nginx access log / APM |
| HTTP 5xx error rate | `> 0.5%` | `> 2%` | Nginx / APM |
| MySQL active connections | `> 140 / 200` | `> 175 / 200` | `mysqld_exporter` |
| MySQL slow queries (`> 0.5s`) | `> 5 / min` | `> 20 / min` | `/var/lib/mysql/slow.log` |
| Redis memory usage | `> 75%` | `> 90%` | `redis_exporter` |
| Celery failed / retried tasks | `> 1 / hr` | `> 5 / hr` | Celery Flower / logs |

## 4. Automated Backups & Restore Drill
- **Daily backup cron (`02:00 UTC`):** `deploy/scripts/backup_mysql.sh` (compressed `.sql.gz`, SHA-256 checksum, 14-day retention). Store an off-site copy in S3 / Backblaze B2 with lifecycle rules.
- **Weekly automated restore test:** `deploy/scripts/restore_mysql_verify.sh` restores into an isolated temporary DB and verifies core table counts.
- **Daily classified expiry:** handled automatically by `celery_beat` (`apps.classifieds.tasks.expire_classified_ads_task`, `max_retries=3` with exponential backoff).

## 5. Safe Rollback Procedure
1. **Before every deploy:** take a fresh backup (`backup_mysql.sh`) and verify the prior image tag is retained.
2. **If a migration fails or 5xx spikes:**
   - Roll back containers to the previous release tag (`docker compose -f deploy/docker-compose.prod.yml up -d --no-build`).
   - If a schema change must be reverted: run `python manage.py migrate <app> <previous_migration>` (both `classifieds.0004` and `classifieds.0005` are reversible).
   - For data corruption only: stop writers, restore latest verified `.sql.gz` into a staging DB, validate counts, and swap cleanly.
