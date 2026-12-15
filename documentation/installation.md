# DealBay Local Installation Guide

## Prerequisites
- Python 3.11+ (tested on Python 3.14.3)
- Node.js 20+ and npm 10+
- MySQL Server 8.0+
- Redis (optional in local dev; Django falls back to in-memory cache when `USE_REDIS=False`)

## 1. MySQL 8 Setup
Create the `dealbay_db` database and user in MySQL 8 (see `database/README.md`):
```sql
CREATE DATABASE IF NOT EXISTS dealbay_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'dealbay_user'@'127.0.0.1' IDENTIFIED BY 'YourStrongPassword123!';
GRANT ALL PRIVILEGES ON dealbay_db.* TO 'dealbay_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

## 2. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend/.env with your DB_PASSWORD and optional Razorpay / SMTP / Cloudinary keys
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_dealbay
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

## 3. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000` in your browser and `http://127.0.0.1:8000/api/docs/` for Swagger API docs.
