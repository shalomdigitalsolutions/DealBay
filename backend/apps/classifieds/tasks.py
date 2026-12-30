import logging

from celery import shared_task
from django.core.cache import cache
from django.core.management import call_command

logger = logging.getLogger("dealbay.classifieds.tasks")


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def expire_classified_ads_task(self):
    """Daily Celery task to expire overdue classified listings with exponential backoff retries."""
    logger.info("Starting expire_classified_ads_task (attempt %s)", self.request.retries + 1)
    call_command("expire_classifieds")
    cache.delete("dealbay:classifieds:active_count")
    logger.info("Completed expire_classified_ads_task")
    return {"status": "ok"}
