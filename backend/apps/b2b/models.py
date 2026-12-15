from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, SoftDeleteModel, TimeStampedModel


class B2BCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "b2b_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class BusinessProfile(TimeStampedModel):
    class BusinessType(models.TextChoices):
        MANUFACTURER = "manufacturer", "Manufacturer"
        WHOLESALER = "wholesaler", "Wholesaler"
        SUPPLIER = "supplier", "Supplier"
        DISTRIBUTOR = "distributor", "Distributor"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="business_profile"
    )
    company_name = models.CharField(max_length=180, db_index=True)
    slug = models.SlugField(max_length=200, unique=True)
    business_type = models.CharField(max_length=30, choices=BusinessType.choices, default=BusinessType.WHOLESALER)
    industry = models.CharField(max_length=120, db_index=True)
    gst_number = models.CharField(max_length=30, blank=True)
    established_year = models.PositiveSmallIntegerField(null=True, blank=True)
    logo_url = models.CharField(max_length=500, blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    description = models.TextField()
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    pincode = models.CharField(max_length=10, blank=True)
    website_url = models.CharField(max_length=300, blank=True)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "business_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return self.company_name


class B2BListing(SoftDeleteModel):
    business = models.ForeignKey(BusinessProfile, on_delete=models.CASCADE, related_name="listings")
    category = models.ForeignKey(B2BCategory, on_delete=models.PROTECT, related_name="listings")
    title = models.CharField(max_length=220, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    description = models.TextField()
    min_order_quantity = models.PositiveIntegerField(default=10, db_index=True)
    unit_label = models.CharField(max_length=40, default="Units")
    price_min = models.DecimalField(max_digits=12, decimal_places=2)
    price_max = models.DecimalField(max_digits=12, decimal_places=2)
    lead_time_days = models.PositiveSmallIntegerField(default=7)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.DRAFT, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "b2b_listings"
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class B2BListingImage(TimeStampedModel):
    listing = models.ForeignKey(B2BListing, on_delete=models.CASCADE, related_name="images")
    image_url = models.CharField(max_length=500)
    is_primary = models.BooleanField(default=False)

    class Meta:
        db_table = "b2b_listing_images"


class QuotationRequest(TimeStampedModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        QUOTED = "quoted", "Quoted"
        ACCEPTED = "accepted", "Accepted"
        CLOSED = "closed", "Closed"

    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="quotation_requests"
    )
    listing = models.ForeignKey(B2BListing, on_delete=models.CASCADE, related_name="quotation_requests")
    quantity = models.PositiveIntegerField()
    target_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    delivery_city = models.CharField(max_length=80)
    requirements = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True)

    class Meta:
        db_table = "quotation_requests"
        ordering = ["-created_at"]


class Quotation(TimeStampedModel):
    class Status(models.TextChoices):
        SENT = "sent", "Sent"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"

    request = models.ForeignKey(QuotationRequest, on_delete=models.CASCADE, related_name="quotations")
    supplier = models.ForeignKey(BusinessProfile, on_delete=models.CASCADE, related_name="sent_quotations")
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    total_price = models.DecimalField(max_digits=14, decimal_places=2)
    delivery_timeline = models.CharField(max_length=120)
    terms = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SENT)

    class Meta:
        db_table = "quotations"
        ordering = ["-created_at"]


class B2BEnquiry(TimeStampedModel):
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="b2b_enquiries")
    business = models.ForeignKey(BusinessProfile, on_delete=models.CASCADE, related_name="enquiries")
    listing = models.ForeignKey(B2BListing, on_delete=models.SET_NULL, null=True, blank=True, related_name="enquiries")
    subject = models.CharField(max_length=200)
    message = models.TextField()
    quantity = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(max_length=20, default="new", db_index=True)
    supplier_reply = models.TextField(blank=True)

    class Meta:
        db_table = "b2b_enquiries"
        ordering = ["-created_at"]
