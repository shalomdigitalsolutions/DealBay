from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel


class UserManager(BaseUserManager):
    def create_user(self, email: str, mobile: str, full_name: str, password: str = None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address")
        if not mobile:
            raise ValueError("Users must have a mobile number")
        email = self.normalize_email(email).lower()
        mobile = normalize_indian_mobile(mobile)
        user = self.model(email=email, mobile=mobile, full_name=full_name.strip(), **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, mobile: str, full_name: str, password: str = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("email_verified", True)
        extra_fields.setdefault("mobile_verified", True)
        extra_fields.setdefault("is_verified", True)
        user = self.create_user(email=email, mobile=mobile, full_name=full_name, password=password, **extra_fields)
        admin_role, _ = Role.objects.get_or_create(
            code="admin",
            defaults={"name": "Admin", "description": "Platform administrator", "requires_verification": False},
        )
        UserRole.objects.get_or_create(
            user=user,
            role=admin_role,
            defaults={"status": UserRole.Status.APPROVED, "approved_at": timezone.now()},
        )
        return user


def normalize_indian_mobile(raw: str) -> str:
    digits = "".join(ch for ch in (raw or "") if ch.isdigit())
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    email = models.EmailField(unique=True, db_index=True)
    mobile = models.CharField(max_length=15, unique=True, db_index=True)
    full_name = models.CharField(max_length=150)

    is_active = models.BooleanField(default=True, db_index=True)
    is_staff = models.BooleanField(default=False)
    email_verified = models.BooleanField(default=False)
    mobile_verified = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False, db_index=True)

    is_suspended = models.BooleanField(default=False, db_index=True)
    suspension_reason = models.TextField(blank=True)

    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    accepted_terms_at = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["mobile", "full_name"]

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.email})"

    def approved_role_codes(self):
        return list(
            self.user_roles.filter(status=UserRole.Status.APPROVED).values_list("role__code", flat=True)
        )


class Role(TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    name = models.CharField(max_length=80)
    description = models.TextField(blank=True)
    requires_verification = models.BooleanField(default=False)

    class Meta:
        db_table = "roles"
        ordering = ["id"]

    def __str__(self):
        return self.name


class UserRole(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending Approval"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        REVOKED = "revoked", "Revoked"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="user_roles")
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="user_roles")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    notes = models.TextField(blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_user_roles",
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "user_roles"
        unique_together = ("user", "role")

    def __str__(self):
        return f"{self.user.email} - {self.role.code} ({self.status})"


class UserProfile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    avatar_url = models.CharField(max_length=500, blank=True)
    bio = models.TextField(blank=True)
    gender = models.CharField(max_length=20, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    city = models.CharField(max_length=80, blank=True, db_index=True)
    state = models.CharField(max_length=80, blank=True)
    pincode = models.CharField(max_length=10, blank=True)
    preferred_language = models.CharField(max_length=30, default="English")

    class Meta:
        db_table = "user_profiles"

    @property
    def completion_percentage(self) -> int:
        fields = [
            self.user.full_name,
            self.user.email_verified,
            self.user.mobile_verified,
            self.avatar_url,
            self.city,
            self.state,
            self.pincode,
            self.bio,
        ]
        filled = sum(1 for item in fields if item)
        return int((filled / len(fields)) * 100)


class UserAddress(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=40, default="Home")
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=15)
    address_line1 = models.CharField(max_length=255)
    address_line2 = models.CharField(max_length=255, blank=True)
    landmark = models.CharField(max_length=150, blank=True)
    city = models.CharField(max_length=80)
    state = models.CharField(max_length=80)
    pincode = models.CharField(max_length=10)
    is_default = models.BooleanField(default=False)

    class Meta:
        db_table = "user_addresses"
        ordering = ["-is_default", "-created_at"]


class UserDocument(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents")
    document_type = models.CharField(max_length=60)
    document_number_masked = models.CharField(max_length=40, blank=True)
    file_url = models.CharField(max_length=500)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_documents",
    )
    review_notes = models.TextField(blank=True)

    class Meta:
        db_table = "user_documents"
        ordering = ["-created_at"]


class UserSession(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sessions")
    refresh_jti = models.CharField(max_length=120, db_index=True)
    device_info = models.CharField(max_length=255, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    last_active_at = models.DateTimeField(default=timezone.now)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "user_sessions"
        ordering = ["-last_active_at"]


class UserVerification(TimeStampedModel):
    class Kind(models.TextChoices):
        EMAIL = "email", "Email Verification"
        MOBILE = "mobile", "Mobile OTP"
        PASSWORD_RESET = "password_reset", "Password Reset"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="verifications")
    verification_type = models.CharField(max_length=20, choices=Kind.choices, db_index=True)
    target = models.CharField(max_length=150)
    otp_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    verified_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "user_verifications"
        ordering = ["-created_at"]
