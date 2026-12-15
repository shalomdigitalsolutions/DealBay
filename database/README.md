# DealBay MySQL 8 Database Setup

Database name: `dealbay_db`
Engine: MySQL 8.0+ (utf8mb4_unicode_ci)

## Manual Setup SQL

Run as MySQL `root` user:

```sql
CREATE DATABASE IF NOT EXISTS dealbay_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'dealbay_user'@'localhost' IDENTIFIED BY 'YourStrongPassword123!';
GRANT ALL PRIVILEGES ON dealbay_db.* TO 'dealbay_user'@'localhost';
CREATE USER IF NOT EXISTS 'dealbay_user'@'127.0.0.1' IDENTIFIED BY 'YourStrongPassword123!';
GRANT ALL PRIVILEGES ON dealbay_db.* TO 'dealbay_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Then configure `backend/.env` with `DB_NAME=dealbay_db`, `DB_USER=dealbay_user`, `DB_PASSWORD`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, and run:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_dealbay
```
