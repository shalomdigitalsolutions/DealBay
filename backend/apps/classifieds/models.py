from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class ClassifiedCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True, default="package")
    description = models.CharField(max_length=240, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "classified_categories"
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class ClassifiedAd(TimeStampedModel):
    class Condition(models.TextChoices):
        NEW = "new", "New"
        LIKE_NEW = "like_new", "Like New"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        SOLD = "sold", "Sold"
        PENDING_REVIEW = "pending_review", "Pending Review"
        REJECTED = "rejected", "Rejected"
        EXPIRED = "expired", "Expired"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="classified_ads",
    )
    category = models.ForeignKey(
        ClassifiedCategory,
        on_delete=models.PROTECT,
        related_name="ads",
    )
    title = models.CharField(max_length=220, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    description = models.TextField()
    price = models.DecimalField(max_digits=12, decimal_places=2, db_index=True)
    is_negotiable = models.BooleanField(default=True)
    condition = models.CharField(
        max_length=20,
        choices=Condition.choices,
        default=Condition.GOOD,
        db_index=True,
    )
    location = models.CharField(max_length=160, db_index=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80, blank=True, default="India")
    seller_name = models.CharField(max_length=140)
    seller_phone = models.CharField(max_length=20)
    seller_verified = models.BooleanField(default=False)
    seller_type = models.CharField(max_length=30, default="Individual")
    images = models.JSONField(default=list, blank=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    views_count = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True)
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "classified_ads"
        ordering = ["-is_featured", "-created_at", "-id"]
        indexes = [
            models.Index(fields=["status", "category", "price"]),
            models.Index(fields=["city", "status", "-created_at"]),
            models.Index(fields=["status", "-is_featured", "-created_at", "-id"], name="cls_stat_feat_cr_id_idx"),
            models.Index(fields=["status", "city", "-is_featured", "-created_at"], name="cls_stat_city_feat_cr_idx"),
        ]

    def __str__(self):
        return self.title

    @property
    def primary_image(self) -> str:
        if isinstance(self.images, list) and self.images:
            return str(self.images[0])
        return "/images/placeholders/shopping.png"


class SavedClassifiedAd(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_classifieds",
    )
    ad = models.ForeignKey(
        ClassifiedAd,
        on_delete=models.CASCADE,
        related_name="saved_by",
    )

    class Meta:
        db_table = "saved_classified_ads"
        unique_together = ("user", "ad")
