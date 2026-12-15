from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, SoftDeleteModel, TimeStampedModel


class ServiceCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "service_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class ServiceProvider(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="service_provider_profile"
    )
    business_name = models.CharField(max_length=180, db_index=True)
    slug = models.SlugField(max_length=200, unique=True)
    tagline = models.CharField(max_length=200, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=1)
    bio = models.TextField()
    avatar_url = models.CharField(max_length=500, blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "service_providers"
        ordering = ["-created_at"]

    def __str__(self):
        return self.business_name


class Service(SoftDeleteModel):
    provider = models.ForeignKey(ServiceProvider, on_delete=models.CASCADE, related_name="services")
    category = models.ForeignKey(ServiceCategory, on_delete=models.PROTECT, related_name="services")
    title = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220, unique=True)
    description = models.TextField()
    base_price = models.DecimalField(max_digits=10, decimal_places=2, db_index=True)
    price_unit = models.CharField(max_length=40, default="Per Visit")
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    image_url = models.CharField(max_length=500, blank=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.DRAFT, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "services"
        ordering = ["-created_at"]


class ServiceArea(TimeStampedModel):
    provider = models.ForeignKey(ServiceProvider, on_delete=models.CASCADE, related_name="service_areas")
    city = models.CharField(max_length=80)
    area_name = models.CharField(max_length=120, blank=True)
    pincode = models.CharField(max_length=10, blank=True)

    class Meta:
        db_table = "service_areas"


class ProviderAvailability(TimeStampedModel):
    provider = models.ForeignKey(ServiceProvider, on_delete=models.CASCADE, related_name="availability_slots")
    day_of_week = models.PositiveSmallIntegerField(help_text="0=Monday .. 6=Sunday")
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_available = models.BooleanField(default=True)

    class Meta:
        db_table = "provider_availability"
        ordering = ["day_of_week", "start_time"]


class ServiceBooking(TimeStampedModel):
    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        IN_PROGRESS = "in_progress", "In Progress"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    booking_number = models.CharField(max_length=40, unique=True, db_index=True)
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="service_bookings"
    )
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="bookings")
    provider = models.ForeignKey(ServiceProvider, on_delete=models.CASCADE, related_name="bookings")
    booking_date = models.DateField(db_index=True)
    time_slot = models.CharField(max_length=40)
    service_address = models.TextField()
    city = models.CharField(max_length=80)
    quoted_price = models.DecimalField(max_digits=10, decimal_places=2)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED, db_index=True)
    payment_status = models.CharField(max_length=20, default="pending")

    class Meta:
        db_table = "service_bookings"
        ordering = ["-created_at"]


class ServiceReview(TimeStampedModel):
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="reviews")
    provider = models.ForeignKey(ServiceProvider, on_delete=models.CASCADE, related_name="reviews")
    booking = models.OneToOneField(ServiceBooking, on_delete=models.CASCADE, related_name="review")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="service_reviews")
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField()

    class Meta:
        db_table = "service_reviews"
        ordering = ["-created_at"]
