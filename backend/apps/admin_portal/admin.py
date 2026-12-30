from django.contrib import admin

from apps.admin_portal.models import (
    AdminActivityLog,
    AdminModuleAssignment,
    AdminPermission,
    AdminProfile,
    PlatformModule,
    PlatformSetting,
    SubscriptionPlan,
)


@admin.register(PlatformModule)
class PlatformModuleAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "role_code", "commission_rate", "is_active", "sort_order")
    list_filter = ("is_active",)
    ordering = ("sort_order",)


@admin.register(AdminPermission)
class AdminPermissionAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "description")


@admin.register(AdminProfile)
class AdminProfileAdmin(admin.ModelAdmin):
    list_display = ("admin_code", "user", "title", "department", "is_super_admin", "is_active", "last_login_at")
    list_filter = ("is_super_admin", "is_active")
    search_fields = ("admin_code", "user__email", "user__full_name")


@admin.register(AdminModuleAssignment)
class AdminModuleAssignmentAdmin(admin.ModelAdmin):
    list_display = ("admin_profile", "module", "is_active", "assigned_by")
    list_filter = ("module", "is_active")


@admin.register(AdminActivityLog)
class AdminActivityLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "admin_user", "module_code", "action", "target_type", "target_id", "ip_address")
    list_filter = ("module_code", "action")
    search_fields = ("description", "admin_user__email")
    readonly_fields = ("created_at",)


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "module", "billing_cycle", "price_inr", "is_active")
    list_filter = ("module", "billing_cycle", "is_active")


@admin.register(PlatformSetting)
class PlatformSettingAdmin(admin.ModelAdmin):
    list_display = ("key", "category", "description", "updated_at")
    list_filter = ("category",)
