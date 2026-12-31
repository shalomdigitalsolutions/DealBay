# DealBay India — Node.js Backend (Hostinger Normal Web/Cloud Hosting)

This backend replaces Django/DRF (`backend/`) with **Node.js + TypeScript + Express.js 5 + Prisma ORM + MySQL 8/MariaDB**, designed exclusively for **Hostinger Managed Node.js Web Hosting / Cloud Hosting** (hPanel) — **no VPS, no Docker, no Redis, no Celery, no Python** in production.

> **Important Plan Check:** You must select a Hostinger plan that supports **Managed Node.js Web Apps** in hPanel (e.g., Business Web Hosting or Cloud Startup/Professional/Enterprise). PHP-only Single/Premium shared hosting plans cannot run a persistent Express.js or Next.js server process.

---

## 1. Architecture Summary

| Concern | Django (Legacy) | Node.js (Hostinger Normal Hosting) |
|---|---|---|
| Runtime & API | Python + Django + DRF | Node.js >=20 + TypeScript + Express 5 |
| ORM & Database | Django ORM + SQLite/MySQL | Prisma ORM + MySQL 8 / MariaDB (`utf8mb4`) |
| Caching | Redis | In-process TTL cache (`src/lib/cache.ts`) |
| Background Jobs | Celery Worker + Broker | MySQL `background_jobs` table + hPanel Cron |
| Scheduled Tasks | Celery Beat | Hostinger Cron Jobs (CLI or HTTPS `X-Cron-Secret`) |
| Auth & Passwords | SimpleJWT + PBKDF2 | JWT Access/Refresh rotation + MySQL blacklist; verifies legacy `pbkdf2_sha256$` and transparently upgrades to `bcrypt` |
| File Uploads | Django Media / Cloudinary | `multer@2` + magic-byte validation + persistent `UPLOAD_DIR` or Cloudinary |
| Payments | Razorpay Python SDK | Razorpay Node SDK + raw-body HMAC-SHA256 webhooks |
| Email / OTP | Django SMTP | `nodemailer` SMTP (`smtp.hostinger.com:587`) |
| DB Backups | `mysqldump` | Prisma JSON.gz + SHA-256 (`dist/scripts/backup-db.js`) |

---

## 2. Hostinger hPanel Setup Steps

### Step A — Create MySQL Database in hPanel
1. Go to **hPanel → Databases → Management**.
2. Create a MySQL database (e.g. `u123456_dealbay`), user, and strong password.
3. Confirm collation is **`utf8mb4_unicode_ci`**.
4. Build `DATABASE_URL`:
   ```
   mysql://<DB_USER>:<URL_ENCODED_PASSWORD>@127.0.0.1:3306/<DB_NAME>
   ```
   *(Use `localhost` or `127.0.0.1` as shown in hPanel's Database Details panel.)*

### Step B — Configure Node.js Web App for the Backend API
1. Go to **hPanel → Websites → Add / Manage → Node.js** (e.g., subdomain `api.<YOUR-DOMAIN>`).
2. Upload `backend-node/` (excluding `node_modules/` and `.env`).
3. Configure:
   - **Node.js version:** `20.x` or `22.x`
   - **Application root:** `backend-node`
   - **Install command:** `npm ci`
   - **Build command:** `npx prisma generate && npm run build`
   - **Startup file / Start command:** `dist/server.js` (or `npm start`)
4. Add **Environment Variables** in hPanel (never commit real secrets — use `.env.example` as your template):
   - `NODE_ENV=production`
   - `PORT` (use Hostinger-assigned port if specified)
   - `DATABASE_URL`
   - `FRONTEND_URL=https://www.<YOUR-DOMAIN>`
   - `CORS_ALLOWED_ORIGINS=https://www.<YOUR-DOMAIN>,https://<YOUR-DOMAIN>`
   - `JWT_ACCESS_SECRET` (64-char random string)
   - `JWT_REFRESH_SECRET` (**different** 64-char random string — server refuses to start in production if identical or < 32 chars)
   - `CRON_SECRET` (32+ char random string)
   - `CLASSIFIED_FEATURED_FEE_INR=199.00`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `DEFAULT_FROM_EMAIL`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `UPLOAD_DIR` (absolute persistent path **outside** the build folder, e.g. `/home/<user>/dealbay_media`), OR `USE_CLOUDINARY=true` with Cloudinary credentials.
   - `BACKUP_DIR` (e.g. `/home/<user>/dealbay_backups`, outside `public_html`!)

### Step C — Push Prisma Schema & Import Data
*(Run once during cutover using hPanel Terminal/SSH if enabled on your plan, or locally pointing to a staging MySQL database before importing SQL dump via phpMyAdmin.)*
```bash
npx prisma db push --skip-generate
# Optional one-time import from exported Django SQLite JSON snapshot:
npx tsx prisma/import_mysql.ts --in /path/to/sqlite_export.json
```
> **Alternative (no SSH):** Run `prisma db push` and `import_mysql.ts` locally against a local MySQL 8 database, export the `.sql` dump, and import it directly via **hPanel → phpMyAdmin**.

### Step D — Configure Hostinger Cron Jobs (Replaces Celery Beat & Worker)
Go to **hPanel → Advanced → Cron Jobs** (replace `/path/to/node` with the path shown by `which node` in hPanel, and `/path/to/backend-node` with your app path):

| Schedule | Purpose | Command |
|---|---|---|
| `*/5 * * * *` | Process async email/notification jobs | `/path/to/node /path/to/backend-node/dist/scripts/process-jobs.js` |
| `0 * * * *` | Expire classified ads past 30 days | `/path/to/node /path/to/backend-node/dist/scripts/expire-classifieds.js` |
| `0 2 * * *` | Daily compressed MySQL JSON backup + SHA-256 | `/path/to/node /path/to/backend-node/dist/scripts/backup-db.js` |

*If CLI Cron cannot invoke Node directly on your plan, trigger expiry over HTTPS:*
```bash
curl -fsS -X POST -H "X-Cron-Secret: <CRON_SECRET>" https://api.<YOUR-DOMAIN>/api/v1/cron/expire-classifieds/
```

### Step E — Configure Razorpay Webhook
In **Razorpay Dashboard → Webhooks**:
- **URL:** `https://api.<YOUR-DOMAIN>/api/v1/payments/webhook/`
- **Secret:** Same value as `RAZORPAY_WEBHOOK_SECRET`
- **Events:** `payment.captured`, `payment.failed`, `refund.processed`

### Step F — Verification After Deployment
1. `GET https://api.<YOUR-DOMAIN>/health/` → expect `{"status":"ok","database":"connected",...}`
2. `GET https://api.<YOUR-DOMAIN>/api/v1/classifieds/categories/` → expect HTTP `200` array
3. Test `Register → Verify OTP → Login → Post Ad → Upload Image → Search → Contact Seller → Featured Ad Payment`

---

## 3. Safe Backup & Restore

- **Automated Backup:** `npm run backup:db` creates `dealbay-backup-<timestamp>.json.gz` + `.sha256` checksum in `BACKUP_DIR`. Always verify the checksum with `sha256sum -c dealbay-backup-<timestamp>.json.gz.sha256`.
- **Restore:** Decompress `.json.gz` to `.json`, verify checksum, then load into a fresh database using:
  ```bash
  npx tsx prisma/import_mysql.ts --in /path/to/dealbay-backup-<timestamp>.json
  ```
- Keep **off-host copies** of backups (download periodically from hPanel File Manager).
- **Never delete `backend/` or `backend/db.sqlite3`** until all milestones and full parity tests are approved.
