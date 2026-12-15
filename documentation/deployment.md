# DealBay Production Deployment Guide

## Recommended Production Topology
- **Reverse Proxy**: Nginx terminating TLS/HTTPS (`certbot` / Let's Encrypt)
- **Frontend**: Next.js 15 (`npm run build && npm run start` on port 3000)
- **Backend**: Django + Gunicorn (`gunicorn config.wsgi:application --workers 4 --bind 127.0.0.1:8000`)
- **Database**: MySQL 8.0 (`dealbay_db`, automated daily `mysqldump` backups)
- **Cache / Async**: Redis + Celery worker (`celery -A config worker -l info`)
- **Media Storage**: Cloudinary (`USE_CLOUDINARY=True`)

## Production Checklist
1. Set `DJANGO_DEBUG=False` and generate a strong `DJANGO_SECRET_KEY`.
2. Configure `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` to your production domain.
3. Supply live/test `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (sandbox fallback is disabled when `DEBUG=False`).
4. Run `python manage.py collectstatic --noinput` and `python manage.py migrate --noinput`.
5. Configure Nginx to proxy `/` -> `http://127.0.0.1:3000` and `/api/`, `/django-admin/`, `/media/` -> `http://127.0.0.1:8000`.
6. Enable automated daily backups of `dealbay_db` and retain encrypted offsite snapshots.
