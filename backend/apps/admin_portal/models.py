from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class PlatformModule(TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    admin_route = models.CharField(max_length=120)
    role_code = models.CharField(max_length=50, unique=True)
    is_active = models.BooleanField(default=True, db_index=True)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "modules"
        ordering = ["sort_order", "id"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class AdminPermission(TimeStampedModel):
    code = models.CharField(max_length=50, unique=True, db_index=True)
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "permissions"
        ordering = ["id"]

    def __str__(self):
        return self.name


class AdminProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="admin_profile"
    )
    admin_code = models.CharField(max_length=32, unique=True, db_index=True)
    title = models.CharField(max_length=120, default="Module Administrator")
    department = models.CharField(max_length=100, blank=True)
    is_super_admin = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    last_login_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_admins",
    )

    class Meta:
        db_table = "admins"
        ordering = ["-is_super_admin", "id"]

    def __str__(self):
        return f"{self.user.full_name} ({'Super Admin' if self.is_super_admin else self.admin_code})"


class AdminModuleAssignment(TimeStampedModel):
    admin_profile = models.ForeignKey(
        AdminProfile, on_delete=models.CASCADE, related_name="assignments"
    )
    module = models.ForeignKey(
        PlatformModule, on_delete=models.CASCADE, related_name="admin_assignments"
    )
    permissions = models.ManyToManyField(AdminPermission, blank=True, related_name="assignments")
    is_active = models.BooleanField(default=True, db_index=True)
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_admin_modules",
    )

    class Meta:
        db_table = "admin_module_assignments"
        unique_together = ("admin_profile", "module")
        ordering = ["module__sort_order", "id"]

    def __str__(self):
        return f"{self.admin_profile.user.email} -> {self.module.code}"


class AdminActivityLog(models.Model):
    admin_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="admin_activity_logs",
    )
    module_code = models.CharField(max_length=40, default="global", db_index=True)
    action = models.CharField(max_length=80, db_index=True)
    target_type = models.CharField(max_length=60, blank=True, db_index=True)
    target_id = models.PositiveBigIntegerField(null=True, blank=True)
    description = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "admin_activity_logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["module_code", "-created_at"]),
            models.Index(fields=["action", "-created_at"]),
        ]

    def __str__(self):
        actor = self.admin_user.email if self.admin_user else "system"
        return f"[{self.module_code}] {actor}: {self.action}"


class SubscriptionPlan(TimeStampedModel):
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=60, unique=True, db_index=True)
    module = models.CharField(max_length=40, default="global", db_index=True)
    billing_cycle = models.CharField(max_length=30, default="monthly")
    price_inr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    features = models.JSONField(default=list, blank=True)
    max_listings = models.PositiveIntegerField(default=10)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "subscriptions"
        ordering = ["module", "price_inr"]

    def __str__(self):
        return f"{self.name} ({self.module})"


class PlatformSetting(TimeStampedModel):
    key = models.CharField(max_length=80, unique=True, db_index=True)
    category = models.CharField(max_length=40, default="general", db_index=True)
    value = models.JSONField(default=dict)
    description = models.CharField(max_length=255, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_settings",
    )

    class Meta:
        db_table = "platform_settings"
        ordering = ["category", "key"]

    def __str__(self):
        return f"{self.category}.{self.key}"
