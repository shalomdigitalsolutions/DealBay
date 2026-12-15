from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, TimeStampedModel


class MatrimonyProfile(TimeStampedModel):
    class Gender(models.TextChoices):
        FEMALE = "female", "Female"
        MALE = "male", "Male"
        OTHER = "other", "Other"

    class PhotoVisibility(models.TextChoices):
        PUBLIC = "public", "Visible to All"
        MEMBERS_ONLY = "members_only", "Visible to Registered Members"
        ACCEPTED_ONLY = "accepted_only", "Visible Only to Accepted Matches"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="matrimony_profile"
    )
    profile_code = models.CharField(max_length=30, unique=True, db_index=True)
    display_name = models.CharField(max_length=120)
    gender = models.CharField(max_length=20, choices=Gender.choices, db_index=True)
    age = models.PositiveSmallIntegerField(db_index=True)
    height_cm = models.PositiveSmallIntegerField(null=True, blank=True)
    marital_status = models.CharField(max_length=40, default="Never Married")
    religion = models.CharField(max_length=60, blank=True)
    mother_tongue = models.CharField(max_length=60, blank=True, db_index=True)
    education = models.CharField(max_length=150, db_index=True)
    occupation = models.CharField(max_length=150, db_index=True)
    annual_income_range = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    about_me = models.TextField()
    family_details = models.TextField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    show_contact_to_matches = models.BooleanField(default=True)
    photo_visibility = models.CharField(
        max_length=20, choices=PhotoVisibility.choices, default=PhotoVisibility.MEMBERS_ONLY
    )
    is_public_preview = models.BooleanField(default=True, db_index=True)
    is_demo = models.BooleanField(default=False)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "matrimony_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.display_name} ({self.profile_code})"


class MatrimonyPreference(TimeStampedModel):
    profile = models.OneToOneField(MatrimonyProfile, on_delete=models.CASCADE, related_name="preferences")
    preferred_gender = models.CharField(max_length=20, blank=True)
    age_min = models.PositiveSmallIntegerField(default=21)
    age_max = models.PositiveSmallIntegerField(default=35)
    education = models.CharField(max_length=150, blank=True)
    occupation = models.CharField(max_length=150, blank=True)
    preferred_cities = models.CharField(max_length=255, blank=True)
    mother_tongue = models.CharField(max_length=80, blank=True)

    class Meta:
        db_table = "matrimony_preferences"


class MatrimonyPhoto(TimeStampedModel):
    profile = models.ForeignKey(MatrimonyProfile, on_delete=models.CASCADE, related_name="photos")
    image_url = models.CharField(max_length=500)
    is_primary = models.BooleanField(default=False)
    is_approved = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "matrimony_photos"
        ordering = ["-is_primary", "id"]


class MatrimonyInterest(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        WITHDRAWN = "withdrawn", "Withdrawn"

    sender = models.ForeignKey(
        MatrimonyProfile, on_delete=models.CASCADE, related_name="sent_interests"
    )
    recipient = models.ForeignKey(
        MatrimonyProfile, on_delete=models.CASCADE, related_name="received_interests"
    )
    message = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)

    class Meta:
        db_table = "matrimony_interests"
        unique_together = ("sender", "recipient")
        ordering = ["-created_at"]


class ProfileBlock(TimeStampedModel):
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="matrimony_blocks_made"
    )
    blocked_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="matrimony_blocks_received"
    )
    reason = models.CharField(max_length=200, blank=True)

    class Meta:
        db_table = "profile_blocks"
        unique_together = ("blocker", "blocked_user")


class ProfileReport(TimeStampedModel):
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="matrimony_reports"
    )
    reported_profile = models.ForeignKey(
        MatrimonyProfile, on_delete=models.CASCADE, related_name="reports"
    )
    reason = models.CharField(max_length=160)
    details = models.TextField(blank=True)
    status = models.CharField(max_length=20, default="open", db_index=True)

    class Meta:
        db_table = "profile_reports"
        ordering = ["-created_at"]
