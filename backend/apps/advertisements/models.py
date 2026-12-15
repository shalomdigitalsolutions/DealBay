from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, TimeStampedModel


class Advertisement(TimeStampedModel):
    class Placement(models.TextChoices):
        HERO = "hero", "Hero Banner"
        HOMEPAGE_BANNER = "homepage_banner", "Homepage Promotional Banner"
        MODULE_SIDEBAR = "module_sidebar", "Module Banner"

    title = models.CharField(max_length=160)
    subtitle = models.CharField(max_length=255, blank=True)
    badge_text = models.CharField(max_length=50, blank=True)
    cta_label = models.CharField(max_length=50, default="Explore Now")
    image_url = models.CharField(max_length=500)
    target_url = models.CharField(max_length=300)
    placement = models.CharField(max_length=30, choices=Placement.choices, default=Placement.HOMEPAGE_BANNER, db_index=True)
    module = models.CharField(max_length=40, default="all", db_index=True)
    status = models.CharField(max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="advertisements"
    )

    class Meta:
        db_table = "advertisements"
        ordering = ["-created_at"]

    def __str__(self):
        return self.title
