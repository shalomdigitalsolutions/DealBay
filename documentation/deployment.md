# DealBay Production Deployment Guide (Vercel + Railway + MySQL)

## Architecture Overview
- **Frontend:** Next.js App Router on **Vercel** (`Root Directory: frontend`)
- **Backend API:** Django + Gunicorn + WhiteNoise on **Railway** (`Root Directory: backend`)
- **Database:** **MySQL 8** managed by Railway (`PyMySQL` driver)
- **Persistent Media Uploads:** **Cloudinary** (`USE_CLOUDINARY=True`)

---

## Railway Backend Deployment Settings
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt && python manage.py collectstatic --noinput`
- **Pre-deploy Command:** `python manage.py migrate --noinput`
- **Start Command:** `gunicorn config.wsgi:application -c gunicorn.conf.py`
- **Healthcheck Path:** `/api/v1/health/` (also available at `/health/`)

*(These commands are preconfigured in [railway.toml](file:///c:/Users/meena/Downloads/DealBay/backend/railway.toml), [Procfile](file:///c:/Users/meena/Downloads/DealBay/backend/Procfile), and [gunicorn.conf.py](file:///c:/Users/meena/Downloads/DealBay/backend/gunicorn.conf.py).)*

---

## Railway Environment Variables
1. `DJANGO_SECRET_KEY` — 50+ character cryptographic random secret
2. `DJANGO_DEBUG=False`
3. `DJANGO_ALLOWED_HOSTS` — Your Railway public domain (plus any custom API domain)
4. **MySQL variables (referenced from Railway MySQL service):**
   - `DB_ENGINE=mysql`
   - `DB_NAME=${{MySQL.MYSQLDATABASE}}`
   - `DB_USER=${{MySQL.MYSQLUSER}}`
   - `DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}`
   - `DB_HOST=${{MySQL.MYSQLHOST}}`
   - `DB_PORT=${{MySQL.MYSQLPORT}}`
5. **Vercel CORS & CSRF origins:**
   - `FRONTEND_URL=https://<your-vercel-domain>`
   - `CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>`
   - `CSRF_TRUSTED_ORIGINS=https://<your-vercel-domain>,https://<your-railway-domain>`
   - *(Optional for preview deployments)* `CORS_ALLOWED_ORIGIN_REGEXES=^https://.*\.vercel\.app$`
6. **Cloudinary persistent media storage:**
   - `USE_CLOUDINARY=True`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (or `CLOUDINARY_URL`)
7. **Razorpay payments:**
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - Note: Sandbox bypass is disabled when `DJANGO_DEBUG=False`.
8. **Optional Redis / SMTP:**
   - Keep `USE_REDIS=False` initially, or attach Railway Redis with `USE_REDIS=True`, `REDIS_URL`, `CELERY_BROKER_URL`.

---

## Database Preservation & Initial Seeding
- All existing migrations in `backend/apps/*/migrations/` are tracked in Git and applied automatically on deploy.
- **Migrating existing MySQL data:** export locally with `mysqldump` and import to Railway MySQL before/after running `python manage.py migrate --noinput`.
- **Fresh demo seed (only on an empty database):** `python manage.py seed_dealbay`.
