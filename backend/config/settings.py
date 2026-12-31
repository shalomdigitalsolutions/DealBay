import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import unquote, urlparse
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def env_csv(name: str, default: str = "") -> list[str]:
    return [item.strip().rstrip("/") for item in os.getenv(name, default).split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG", True)

_DEV_SECRET_FALLBACK = "dealbay-dev-insecure-key-change-before-production-deployment-2026"
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "").strip()
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = _DEV_SECRET_FALLBACK
    else:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG=False.")
elif not DEBUG and (SECRET_KEY == _DEV_SECRET_FALLBACK or SECRET_KEY.startswith("dealbay-local-dev") or len(SECRET_KEY) < 32):
    raise ImproperlyConfigured("Production DJANGO_SECRET_KEY must be strong (at least 32 chars) and not a dev placeholder.")

ALLOWED_HOSTS = [h.strip() for h in os.getenv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]

# Automatically trust Railway runtime domains and Railway internal healthcheck host
RAILWAY_PUBLIC_DOMAIN = os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
RAILWAY_PRIVATE_DOMAIN = os.getenv("RAILWAY_PRIVATE_DOMAIN", "").strip()
for _host in (RAILWAY_PUBLIC_DOMAIN, RAILWAY_PRIVATE_DOMAIN):
    if _host and _host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_host)
if (os.getenv("RAILWAY_ENVIRONMENT") or RAILWAY_PUBLIC_DOMAIN) and "healthcheck.railway.app" not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append("healthcheck.railway.app")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "django_filters",
    "drf_spectacular",
    # DealBay modular apps
    "apps.common",
    "apps.accounts",
    "apps.moderation",
    "apps.notifications",
    "apps.messaging",
    "apps.payments",
    "apps.advertisements",
    "apps.analytics",
    "apps.shopping",
    "apps.b2b",
    "apps.jobs",
    "apps.matrimony",
    "apps.services",
    "apps.education",
    "apps.classifieds",
    "apps.admin_portal",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database: MySQL 8 in production (supports DB_* vars, Railway MYSQL* vars, or MYSQL_URL)
DB_ENGINE = os.getenv("DB_ENGINE", "mysql").strip().lower()
DB_CONN_MAX_AGE = int(os.getenv("DB_CONN_MAX_AGE", "60"))

if DB_ENGINE == "sqlite":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / os.getenv("SQLITE_NAME", "db.sqlite3"),
        }
    }
else:
    mysql_url = os.getenv("MYSQL_URL", "").strip() or os.getenv("DATABASE_URL", "").strip()
    if mysql_url.startswith("mysql"):
        parsed = urlparse(mysql_url)
        db_name = unquote((parsed.path or "").lstrip("/")) or os.getenv("DB_NAME", "dealbay_db")
        db_user = unquote(parsed.username or "") or os.getenv("DB_USER", "dealbay_user")
        db_password = unquote(parsed.password or "") or os.getenv("DB_PASSWORD", "")
        db_host = parsed.hostname or os.getenv("DB_HOST", "127.0.0.1")
        db_port = str(parsed.port or os.getenv("DB_PORT", "3306"))
    else:
        db_name = os.getenv("DB_NAME") or os.getenv("MYSQLDATABASE") or "dealbay_db"
        db_user = os.getenv("DB_USER") or os.getenv("MYSQLUSER") or "dealbay_user"
        db_password = os.getenv("DB_PASSWORD") or os.getenv("MYSQLPASSWORD") or ""
        db_host = os.getenv("DB_HOST") or os.getenv("MYSQLHOST") or "127.0.0.1"
        db_port = os.getenv("DB_PORT") or os.getenv("MYSQLPORT") or "3306"

    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.mysql",
            "NAME": db_name,
            "USER": db_user,
            "PASSWORD": db_password,
            "HOST": db_host,
            "PORT": str(db_port),
            "CONN_MAX_AGE": DB_CONN_MAX_AGE,
            "CONN_HEALTH_CHECKS": True,
            "OPTIONS": {
                "charset": "utf8mb4",
                "init_command": "SET sql_mode='STRICT_TRANS_TABLES'",
            },
        }
    }

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-in"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = Path(os.getenv("DJANGO_STATIC_ROOT", str(BASE_DIR / "staticfiles")))
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.getenv("DJANGO_MEDIA_ROOT", str(BASE_DIR / "media")))

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS & CSRF (in production DEBUG=False, do not silently trust localhost origins)
_DEV_ORIGIN_DEFAULT = "http://localhost:3000,http://127.0.0.1:3000" if DEBUG else ""
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000" if DEBUG else "").strip().rstrip("/")
CORS_ALLOWED_ORIGINS = env_csv("CORS_ALLOWED_ORIGINS", _DEV_ORIGIN_DEFAULT)
if FRONTEND_URL and FRONTEND_URL not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append(FRONTEND_URL)

CORS_ALLOWED_ORIGIN_REGEXES = [
    r.strip() for r in os.getenv("CORS_ALLOWED_ORIGIN_REGEXES", "").split(",") if r.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = env_csv("CSRF_TRUSTED_ORIGINS", _DEV_ORIGIN_DEFAULT)
if FRONTEND_URL and FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)
if RAILWAY_PUBLIC_DOMAIN:
    railway_https = f"https://{RAILWAY_PUBLIC_DOMAIN}"
    if railway_https not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(railway_https)

# Caching (graceful degradation on transient Redis outages)
USE_REDIS = env_bool("USE_REDIS", False)
if USE_REDIS:
    CACHES = {
        "default": {
            "BACKEND": "django_redis.cache.RedisCache",
            "LOCATION": os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0"),
            "OPTIONS": {
                "CLIENT_CLASS": "django_redis.client.DefaultClient",
                "IGNORE_EXCEPTIONS": True,
                "SOCKET_CONNECT_TIMEOUT": 2,
                "SOCKET_TIMEOUT": 2,
                "RETRY_ON_TIMEOUT": True,
                "CONNECTION_POOL_KWARGS": {"max_connections": 50},
            },
        }
    }
    DJANGO_REDIS_LOG_IGNORED_EXCEPTIONS = True
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "dealbay-local-cache",
        }
    }

# Celery (reliability: acks_late, worker-loss rejection, startup retry, beat schedule)
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://127.0.0.1:6379/1")
CELERY_RESULT_BACKEND = os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0")
CELERY_TASK_ALWAYS_EAGER = not USE_REDIS
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_TASK_ACKS_LATE = True
CELERY_TASK_REJECT_ON_WORKER_LOST = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_TASK_SOFT_TIME_LIMIT = 60
CELERY_TASK_TIME_LIMIT = 120
CELERY_BEAT_SCHEDULE = {
    "expire-classified-ads-daily": {
        "task": "apps.classifieds.tasks.expire_classified_ads_task",
        "schedule": timedelta(hours=24),
    },
}

# DRF & JWT
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticatedOrReadOnly",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "apps.common.pagination.DealBayPagination",
    "PAGE_SIZE": 12,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "200/minute",
        "user": "600/minute",
        "auth": "20/minute",
        "contact": "15/minute",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTES", "60"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.getenv("JWT_REFRESH_DAYS", "14"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "DealBay API",
    "DESCRIPTION": "DealBay Multi-Service Indian Digital Marketplace API (Shopping, B2B, Jobs, Matrimony, Local Services, Education).",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# Email
EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "DealBay <noreply@dealbay.local>")

# Razorpay
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")

# Cloudinary (supports either CLOUDINARY_URL or separate CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET)
USE_CLOUDINARY = env_bool("USE_CLOUDINARY", False)
CLOUDINARY_URL = os.getenv("CLOUDINARY_URL", "").strip()
if CLOUDINARY_URL.startswith("cloudinary://"):
    _parsed_cl = urlparse(CLOUDINARY_URL)
    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "") or (_parsed_cl.hostname or "")
    CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "") or unquote(_parsed_cl.username or "")
    CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "") or unquote(_parsed_cl.password or "")
else:
    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "")

# Classifieds monetization (featured ad fee resolved authoritatively server-side)
CLASSIFIED_FEATURED_FEE_INR = os.getenv("CLASSIFIED_FEATURED_FEE_INR", "199.00")

# Upload constraints
MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx"}

# Structured logging (stdout + optional rotating file logs when DJANGO_LOG_DIR is set)
_LOG_DIR = os.getenv("DJANGO_LOG_DIR", "").strip()
_LOG_HANDLERS: dict = {
    "console": {"class": "logging.StreamHandler", "formatter": "standard"},
}
_ACTIVE_HANDLERS = ["console"]
if _LOG_DIR:
    Path(_LOG_DIR).mkdir(parents=True, exist_ok=True)
    _LOG_HANDLERS["file"] = {
        "class": "logging.handlers.RotatingFileHandler",
        "filename": str(Path(_LOG_DIR) / "django.log"),
        "maxBytes": 10 * 1024 * 1024,
        "backupCount": 5,
        "formatter": "standard",
    }
    _ACTIVE_HANDLERS.append("file")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "standard": {
            "format": "[%(asctime)s] %(levelname)s %(name)s: %(message)s",
        },
    },
    "handlers": _LOG_HANDLERS,
    "root": {
        "handlers": _ACTIVE_HANDLERS,
        "level": os.getenv("DJANGO_LOG_LEVEL", "INFO"),
    },
    "loggers": {
        "django.request": {"handlers": _ACTIVE_HANDLERS, "level": "WARNING", "propagate": False},
        "django_redis": {"handlers": _ACTIVE_HANDLERS, "level": "WARNING", "propagate": False},
        "dealbay": {"handlers": _ACTIVE_HANDLERS, "level": os.getenv("DJANGO_LOG_LEVEL", "INFO"), "propagate": False},
        "celery": {"handlers": _ACTIVE_HANDLERS, "level": "INFO", "propagate": False},
    },
}

# Security hardening in production (behind Nginx HTTPS reverse proxy)
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    USE_X_FORWARDED_HOST = True
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", False)
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    CSRF_COOKIE_HTTPONLY = False
    SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = env_bool("DJANGO_HSTS_PRELOAD", False)
    SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
    X_FRAME_OPTIONS = "DENY"
