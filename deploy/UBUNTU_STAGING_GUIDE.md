# DealBay India — Ubuntu 24.04 LTS Staging Deployment Guide

> **Safety Notice:** Use a **separate staging server and staging database** (`dealbay_staging`). Never point staging at production or overwrite `backend/db.sqlite3`. Do **not** commit real `.env.staging` files or secrets to Git.

## 1. Server Preparation (Ubuntu 24.04 LTS, 4 vCPU, 8 GB RAM, 60 GB NVMe)
SSH into the fresh Ubuntu server and run the bootstrap script:
```bash
git clone <your-dealbay-repo-url> /opt/dealbay
cd /opt/dealbay
sudo bash deploy/scripts/setup_ubuntu_staging.sh
```
This installs Docker Engine + Compose v2, UFW (`22`, `80`, `443` only), `fail2ban`, `certbot`, `jq`, `htop`, kernel TCP tuning (`somaxconn=4096`), a 2 GB swap safety buffer, and `/var/backups/dealbay` (`chmod 700`).

## 2. Environment Variables (Keep Outside Git)
Copy the three templates and replace **every** `<placeholder>` with strong unique secrets (`python3 -c "import secrets; print(secrets.token_urlsafe(48))"`):
```bash
cp deploy/.env.staging.example deploy/.env.staging
cp backend/.env.staging.example backend/.env.staging
cp frontend/.env.staging.example frontend/.env.staging
chmod 600 deploy/.env.staging backend/.env.staging frontend/.env.staging
```
Confirm:
- `DJANGO_DEBUG=False`
- `DB_NAME=dealbay_staging` (isolated staging database)
- `USE_REDIS=True`, `USE_CLOUDINARY=True`, `NEXT_PUBLIC_USE_STATIC_DATA=false`
- **Razorpay TEST/sandbox keys only** (`rzp_test_*`) on staging
- Exact HTTPS origins in `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS`

## 3. First-Time TLS / SSL Certificate Bootstrap (Let's Encrypt)
Nginx cannot start with SSL enabled before certs exist. Update your real domains inside **both** `deploy/nginx/dealbay.staging.bootstrap.conf` and `deploy/nginx/dealbay.staging.conf`, then:
```bash
# 1) Temporarily start Nginx with HTTP-only bootstrap config
docker run --rm -d --name dealbay_acme -p 80:80 \
  -v /opt/dealbay/deploy/nginx/dealbay.staging.bootstrap.conf:/etc/nginx/nginx.conf:ro \
  -v /var/www/certbot:/var/www/certbot \
  nginx:1.27-alpine

# 2) Issue TLS certificate via ACME webroot
sudo certbot certonly --webroot -w /var/www/certbot \
  -d staging.dealbay.example.com \
  -d api-staging.dealbay.example.com \
  --email ops@dealbay.example.com --agree-tos --no-eff-email

# 3) Stop temporary bootstrap container
docker stop dealbay_acme
```

## 4. Database Initialization, Stack Startup & Migrations
```bash
cd /opt/dealbay
docker compose -f deploy/docker-compose.staging.yml --env-file deploy/.env.staging up -d --build
```
`backend` automatically runs `python manage.py migrate --noinput` (including `classifieds.0004` composite indexes and `classifieds.0005` MySQL `FULLTEXT` index) and `collectstatic --noinput` before starting Gunicorn. `celery_worker`, `celery_beat`, and `nginx` wait for `backend` to report healthy.

Verify status & health:
```bash
docker compose -f deploy/docker-compose.staging.yml ps
docker compose -f deploy/docker-compose.staging.yml logs -f backend
```

## 5. Admin Security Hardening (Preserve Audit History)
Preview first (safe `--dry-run` default):
```bash
docker compose -f deploy/docker-compose.staging.yml exec backend \
  python manage.py harden_staging_admins
```
Apply with a strong rotated Super Admin password (never hardcoded in repo):
```bash
docker compose -f deploy/docker-compose.staging.yml exec \
  -e NEW_SUPERADMIN_PASSWORD="<16+char-strong-unique-password>" \
  backend python manage.py harden_staging_admins --apply
```
This disables `admin@dealbay.local` and all 7 seeded module-admin demo accounts, revokes their JWT refresh tokens, rotates the primary Super Admin password, and logs the action in `AdminActivityLog` **without deleting any rows or audit history**.

## 6. Redis & Celery Verification
```bash
# Redis memory policy & ping
docker compose -f deploy/docker-compose.staging.yml exec redis \
  sh -c 'redis-cli -a "$REDIS_PASSWORD" INFO memory | grep -E "used_memory_human|maxmemory_human|maxmemory_policy"'

# Celery worker ping & beat schedule check
docker compose -f deploy/docker-compose.staging.yml exec celery_worker celery -A config inspect ping
docker compose -f deploy/docker-compose.staging.yml exec celery_worker \
  python -c "import os,django; os.environ['DJANGO_SETTINGS_MODULE']='config.settings'; django.setup(); from apps.classifieds.tasks import expire_classified_ads_task; print(expire_classified_ads_task.delay().id)"
```

## 7. Automated Backups & Certbot Renewal Cron
Add via `sudo crontab -e`:
```cron
# Daily MySQL staging backup (02:00 UTC) — executes inside Compose network (3306 stays private!)
0 2 * * * COMPOSE_FILE=/opt/dealbay/deploy/docker-compose.staging.yml DB_USER=root DB_NAME=dealbay_staging MYSQL_PWD='<mysql-root-pw>' bash /opt/dealbay/deploy/scripts/backup_mysql.sh >> /var/log/dealbay-backup.log 2>&1

# Weekly restore drill (Sunday 03:30 UTC)
30 3 * * 0 COMPOSE_FILE=/opt/dealbay/deploy/docker-compose.staging.yml DB_USER=root MYSQL_PWD='<mysql-root-pw>' bash /opt/dealbay/deploy/scripts/restore_mysql_verify.sh "$(ls -t /var/backups/dealbay/dealbay-mysql-*.sql.gz | head -1)" >> /var/log/dealbay-restore.log 2>&1

# Let's Encrypt auto-renew + Nginx reload
15 4 * * * certbot renew --quiet --deploy-hook "docker compose -f /opt/dealbay/deploy/docker-compose.staging.yml exec -T nginx nginx -s reload"
```
*(Run `backup_mysql.sh` against the MySQL container network or via `docker compose exec -T mysql mysqldump ...` since port `3306` is intentionally not exposed on the host.)*

## 8. Monitoring, Restart & Rollback
- **Smoke check:** `bash deploy/scripts/staging_smoke_e2e.sh https://staging.dealbay.example.com https://api-staging.dealbay.example.com/api/v1`
- **Live resource watch:** `docker stats` and `htop` during load tests.
- **Restart a single service:** `docker compose -f deploy/docker-compose.staging.yml restart backend`
- **Rollback a failed release:**
  1. Re-deploy previous Git tag/image: `git checkout <previous-tag> && docker compose -f deploy/docker-compose.staging.yml --env-file deploy/.env.staging up -d --build`
  2. Reverse migration if required (reversible): `docker compose -f deploy/docker-compose.staging.yml exec backend python manage.py migrate classifieds 0003`
  3. Restore verified backup into a separate DB, verify table counts, and swap.

## 9. Real-World Linux Load Testing (Run From Separate Machine)
```bash
k6 run -e BASE_URL=https://api-staging.dealbay.example.com/api/v1 deploy/loadtest/dealbay_k6.js
# OR Locust:
locust -f deploy/loadtest/locustfile.py --host=https://api-staging.dealbay.example.com --headless -u 100 -r 10 -t 2m
```
Record `RPS`, `P50`, `P95`, `P99`, `2xx`, `4xx`, `429` *(intentional rate limit)*, `5xx`, `conn_failures`, `docker stats` CPU/RAM, MySQL `Max_used_connections`, and Redis `used_memory_human` at **100, 250, 500, and 1,000 VUs**.
