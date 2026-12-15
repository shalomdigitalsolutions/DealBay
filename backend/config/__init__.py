import pymysql

pymysql.install_as_MySQLdb()
# Django 6 checks MySQLdb.__version__ >= 2.2.1; PyMySQL 1.x works cleanly when version_info is declared.
if getattr(pymysql, "version_info", (0,)) < (2, 2, 1):
    pymysql.version_info = (2, 2, 7, "final", 0)
    pymysql.__version__ = "2.2.7"

from .celery import app as celery_app

__all__ = ("celery_app",)
