import multiprocessing
import os

bind = f"0.0.0.0:{os.getenv('PORT', '8000')}"
# Standard formula: (2 * CPU) + 1 capped cleanly by WEB_CONCURRENCY env var
_default_workers = min(8, max(2, (multiprocessing.cpu_count() * 2) + 1))
workers = int(os.getenv("WEB_CONCURRENCY", str(_default_workers)))
threads = int(os.getenv("GUNICORN_THREADS", "4"))
worker_class = os.getenv("GUNICORN_WORKER_CLASS", "gthread")
# Recycle workers periodically to prevent slow memory creep under sustained load
max_requests = int(os.getenv("GUNICORN_MAX_REQUESTS", "1000"))
max_requests_jitter = int(os.getenv("GUNICORN_MAX_REQUESTS_JITTER", "100"))
timeout = int(os.getenv("GUNICORN_TIMEOUT", "60"))
graceful_timeout = 30
keepalive = 5
worker_tmp_dir = "/dev/shm" if os.path.isdir("/dev/shm") else None
accesslog = "-"
errorlog = "-"
loglevel = os.getenv("GUNICORN_LOG_LEVEL", "info")
forwarded_allow_ips = os.getenv("GUNICORN_FORWARDED_ALLOW_IPS", "*")
