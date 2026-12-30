from django.contrib import admin

from apps.classifieds.models import ClassifiedAd, ClassifiedCategory, SavedClassifiedAd


@admin.register(ClassifiedCategory)
class ClassifiedCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "sort_order", "is_active")
    list_filter = ("is_active",)
    prepopulated_fields = {"slug": ("name",)}
    ordering = ("sort_order", "name")


@admin.register(ClassifiedAd)
class ClassifiedAdAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "price", "condition", "city", "seller_name", "status", "is_featured", "views_count")
    list_filter = ("status", "condition", "category", "is_featured")
    search_fields = ("title", "seller_name", "seller_phone", "location", "city")
    readonly_fields = ("views_count", "created_at", "updated_at")


@admin.register(SavedClassifiedAd)
class SavedClassifiedAdAdmin(admin.ModelAdmin):
    list_display = ("user", "ad", "created_at")
