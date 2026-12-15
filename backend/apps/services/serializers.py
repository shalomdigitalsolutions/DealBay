from rest_framework import serializers

from apps.services.models import (
    ProviderAvailability,
    Service,
    ServiceArea,
    ServiceBooking,
    ServiceCategory,
    ServiceProvider,
    ServiceReview,
)


class ServiceCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceCategory
        fields = ("id", "name", "slug", "icon", "image_url", "is_active")


class ServiceAreaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceArea
        fields = ("id", "city", "area_name", "pincode")


class ProviderAvailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = ProviderAvailability
        fields = ("id", "day_of_week", "start_time", "end_time", "is_available")


class ServiceProviderSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source="user.full_name", read_only=True)
    service_areas = ServiceAreaSerializer(many=True, read_only=True)
    availability_slots = ProviderAvailabilitySerializer(many=True, read_only=True)

    class Meta:
        model = ServiceProvider
        fields = (
            "id",
            "user",
            "owner_name",
            "business_name",
            "slug",
            "tagline",
            "experience_years",
            "bio",
            "avatar_url",
            "document_url",
            "city",
            "state",
            "rating_avg",
            "review_count",
            "status",
            "is_verified",
            "rejection_reason",
            "service_areas",
            "availability_slots",
            "created_at",
        )
        read_only_fields = (
            "user",
            "slug",
            "rating_avg",
            "review_count",
            "status",
            "is_verified",
            "rejection_reason",
            "created_at",
        )


class ServiceSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    provider_name = serializers.CharField(source="provider.business_name", read_only=True)
    provider_slug = serializers.CharField(source="provider.slug", read_only=True)
    provider_verified = serializers.BooleanField(source="provider.is_verified", read_only=True)
    submit_for_approval = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Service
        fields = (
            "id",
            "provider",
            "provider_name",
            "provider_slug",
            "provider_verified",
            "category",
            "category_name",
            "title",
            "slug",
            "description",
            "base_price",
            "price_unit",
            "duration_minutes",
            "image_url",
            "city",
            "state",
            "rating_avg",
            "review_count",
            "status",
            "rejection_reason",
            "submit_for_approval",
            "created_at",
        )
        read_only_fields = (
            "provider",
            "slug",
            "rating_avg",
            "review_count",
            "status",
            "rejection_reason",
            "created_at",
        )


class ServiceBookingSerializer(serializers.ModelSerializer):
    service_title = serializers.CharField(source="service.title", read_only=True)
    provider_name = serializers.CharField(source="provider.business_name", read_only=True)
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)

    class Meta:
        model = ServiceBooking
        fields = (
            "id",
            "booking_number",
            "customer",
            "customer_name",
            "service",
            "service_title",
            "provider",
            "provider_name",
            "booking_date",
            "time_slot",
            "service_address",
            "city",
            "quoted_price",
            "notes",
            "status",
            "payment_status",
            "created_at",
        )
        read_only_fields = ("booking_number", "customer", "provider", "quoted_price", "status", "payment_status", "created_at")


class ServiceReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = ServiceReview
        fields = ("id", "service", "booking", "user", "user_name", "rating", "comment", "created_at")
        read_only_fields = ("service", "user", "user_name", "created_at")

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value
