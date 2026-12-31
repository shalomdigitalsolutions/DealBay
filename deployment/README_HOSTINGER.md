# DealBay India — Hostinger Deployment Guide (Business / Cloud Hosting — No VPS)

> **Architecture Update:** DealBay's production target has moved from Hostinger VPS (Docker/Django/Redis/Celery) to **Hostinger normal Business / Cloud Web Hosting with Managed Node.js Web Apps + MySQL 8 / MariaDB + Cron Jobs**.
>
> **Strict Architecture Guarantees:**
> - **NO VPS / NO root SSH administration**
> - **NO Docker**
> - **NO Redis** (replaced by in-process TTL cache in `backend-node/src/lib/cache.ts`)
> - **NO Celery** (replaced by MySQL `background_jobs` table + Hostinger Cron Jobs)
> - **NO Python** in the final production runtime

> [!IMPORTANT]
> **Hostinger Plan Requirement:** Choose a Hostinger plan that includes **Managed Node.js Web Apps** in hPanel (**Business Web Hosting** or **Cloud Startup / Professional / Enterprise**). PHP-only Single/Premium shared hosting plans cannot run persistent Node.js / Express / Next.js server processes.

---

## 1. Production Directory Structure

| Component | Repository Path | Hostinger Deployment Target | Domain Placeholder |
|---|---|---|---|
| **Frontend** | `frontend/` (Next.js 15 standalone) | hPanel Node.js Web App #1 | `https://www.<YOUR-DOMAIN>` |
| **Backend API** | `backend-node/` (Express 5 + Prisma) | hPanel Node.js Web App #2 | `https://api.<YOUR-DOMAIN>` |
| **Database** | Prisma 86-model schema (`utf8mb4`) | hPanel MySQL 8 / MariaDB | Local DB host from hPanel |
| **Media Storage** | `UPLOAD_DIR` or Cloudinary | Persistent dir outside build folder (e.g. `/home/<user>/dealbay_media`) or Cloudinary | Served via `/media/*` or CDN |
| **Backups** | `dist/scripts/backup-db.js` | Persistent dir outside `public_html` (e.g. `/home/<user>/dealbay_backups`) | Off-host copy recommended |

*(Legacy VPS files inside `deployment/` are preserved untouched for archival reference and should **not** be used on normal Business/Cloud Web Hosting. Do **not** delete `backend/` or `backend/db.sqlite3` until all milestones and full parity testing are approved.)*

---

## 2. Step-by-Step Deployment Instructions (hPanel)

### Step 1 — Create MySQL 8 / MariaDB Database
1. Open **hPanel → Databases → Management**.
2. Create a database, user, and strong password (collation **`utf8mb4_unicode_ci`**).
3. Record the `DATABASE_URL`:
   ```text
   mysql://<DB_USER>:<URL_ENCODED_PASSWORD>@127.0.0.1:3306/<DB_NAME>
   ```
   *(Replace host with the exact value displayed in hPanel if it differs from `127.0.0.1`.)*

### Step 2 — Deploy Backend Node.js Web App (`backend-node/`)
1. Go to **hPanel → Websites → Node.js** for `api.<YOUR-DOMAIN>`.
2. Upload `backend-node/` (exclude `node_modules/` and `.env`).
3. Configure:
   - **Node.js Version:** `20.x` or `22.x`
   - **Install Command:** `npm ci`
   - **Build Command:** `npx prisma generate && npm run build`
   - **Start Command / Entrypoint:** `dist/server.js` (or `npm start`)
4. Set Environment Variables in hPanel (template: `backend-node/.env.example`):
   - `NODE_ENV=production`
   - `PORT` (use Hostinger-assigned port if provided)
   - `DATABASE_URL`
   - `FRONTEND_URL=https://www.<YOUR-DOMAIN>`
   - `CORS_ALLOWED_ORIGINS=https://www.<YOUR-DOMAIN>,https://<YOUR-DOMAIN>`
   - `JWT_ACCESS_SECRET` — **64-char random string**
   - `JWT_REFRESH_SECRET` — **different 64-char random string** *(server refuses to boot in production if missing, weak, or identical)*
   - `CRON_SECRET` — 32+ char random string
   - `CLASSIFIED_FEATURED_FEE_INR=199.00`
   - `ADVERTISEMENT_FEE_INR=499.00`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `DEFAULT_FROM_EMAIL`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `UPLOAD_DIR` (absolute path outside build directory) **OR** `USE_CLOUDINARY=true` with Cloudinary credentials
   - `BACKUP_DIR` (absolute path outside `public_html`)

### Step 3 — Initialize Schema & Migrate Existing Data
*(Perform once via hPanel Terminal if enabled, or run against a local MySQL 8 instance and import the resulting `.sql` dump via **hPanel → phpMyAdmin**.)*
```bash
cd backend-node
npx prisma db push --skip-generate
# One-time import from exported Django SQLite snapshot:
npx tsx prisma/import_mysql.ts --in /path/to/sqlite_export.json
```

### Step 4 — Deploy Frontend Next.js Web App (`frontend/`)
1. Go to **hPanel → Websites → Node.js** for `www.<YOUR-DOMAIN>`.
2. Upload `frontend/` (exclude `node_modules/` and `.next/`).
3. Configure environment variables:
   - `NODE_ENV=production`
   - `NEXT_PUBLIC_USE_STATIC_DATA=false`
   - `NEXT_PUBLIC_API_BASE_URL=https://api.<YOUR-DOMAIN>/api/v1`
4. Set:
   - **Node.js Version:** `20.x` or `22.x`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`

### Step 5 — Configure DNS & SSL in hPanel
1. Point `A` / `CNAME` records for `@`, `www`, and `api` to your Hostinger hosting target *(only after confirming domain ownership)*.
2. Enable **Free SSL (Let's Encrypt)** for all domains in **hPanel → Security → SSL** and force HTTPS redirect.

### Step 6 — Schedule Hostinger Cron Jobs (Replaces Celery)
Go to **hPanel → Advanced → Cron Jobs** (replace `/path/to/node` with output of `which node`):

| Schedule | Purpose | Command |
|---|---|---|
| `*/5 * * * *` | Process MySQL `background_jobs` queue | `/path/to/node /path/to/backend-node/dist/scripts/process-jobs.js` |
| `0 * * * *` | Expire classified ads past 30 days | `/path/to/node /path/to/backend-node/dist/scripts/expire-classifieds.js` |
| `0 2 * * *` | Daily compressed MySQL JSON backup + SHA-256 | `/path/to/node /path/to/backend-node/dist/scripts/backup-db.js` |

*HTTPS Cron Fallback (if CLI Node execution is restricted on your plan):*
```bash
curl -fsS -X POST -H "X-Cron-Secret: <CRON_SECRET>" https://api.<YOUR-DOMAIN>/api/v1/cron/expire-classifieds/
```

### Step 7 — Configure Razorpay Webhooks & Rotate Admin Secrets
1. In **Razorpay Dashboard → Webhooks**:
   - **URL:** `https://api.<YOUR-DOMAIN>/api/v1/payments/webhook/`
   - **Secret:** Same as `RAZORPAY_WEBHOOK_SECRET`
   - **Events:** `payment.captured`, `payment.failed`, `refund.processed`
2. Rotate the seeded Super Admin password immediately after first login via `/admin-portal/auth/change-password/` and disable/delete unused test admin accounts.

---

## 3. Backup, Restore & Verification

- **Manual Backup:** `npm run backup:db` → creates `dealbay-backup-<timestamp>.json.gz` + `.sha256`.
- **Checksum Verify:** `sha256sum -c dealbay-backup-<timestamp>.json.gz.sha256`
- **Safe Restore (into a fresh DB):** Decompress `.json.gz` → run `npx tsx prisma/import_mysql.ts --in <backup.json>`.
- **Smoke Checks:**
  1. `GET https://api.<YOUR-DOMAIN>/health/` → `{"status":"ok","database":"connected",...}`
  2. `GET https://api.<YOUR-DOMAIN>/api/v1/classifieds/categories/` → HTTP `200`
  3. `POST https://api.<YOUR-DOMAIN>/api/v1/admin-portal/auth/login/` → verify Super Admin & Module Admin RBAC isolation
  4. Run `npm audit --omit=dev` from an online machine before final launch.
