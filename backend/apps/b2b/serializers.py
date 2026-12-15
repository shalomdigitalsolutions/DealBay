from rest_framework import serializers

from apps.b2b.models import (
    B2BCategory,
    B2BEnquiry,
    B2BListing,
    B2BListingImage,
    BusinessProfile,
    Quotation,
    QuotationRequest,
)


class B2BCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = B2BCategory
        fields = ("id", "name", "slug", "icon", "image_url", "is_active")


class BusinessProfileSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = BusinessProfile
        fields = (
            "id",
            "user",
            "owner_name",
            "company_name",
            "slug",
            "business_type",
            "industry",
            "gst_number",
            "established_year",
            "logo_url",
            "document_url",
            "description",
            "city",
            "state",
            "pincode",
            "website_url",
            "status",
            "is_verified",
            "rejection_reason",
            "created_at",
        )
        read_only_fields = ("user", "slug", "status", "is_verified", "rejection_reason", "created_at")


class B2BListingImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = B2BListingImage
        fields = ("id", "image_url", "is_primary")


class B2BListingSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    company_name = serializers.CharField(source="business.company_name", read_only=True)
    business_slug = serializers.CharField(source="business.slug", read_only=True)
    business_type = serializers.CharField(source="business.business_type", read_only=True)
    business_verified = serializers.BooleanField(source="business.is_verified", read_only=True)
    images = B2BListingImageSerializer(many=True, read_only=True)
    primary_image = serializers.SerializerMethodField()
    image_urls = serializers.ListField(
        child=serializers.CharField(max_length=500), write_only=True, required=False
    )
    submit_for_approval = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = B2BListing
        fields = (
            "id",
            "business",
            "company_name",
            "business_slug",
            "business_type",
            "business_verified",
            "category",
            "category_name",
            "title",
            "slug",
            "description",
            "min_order_quantity",
            "unit_label",
            "price_min",
            "price_max",
            "lead_time_days",
            "city",
            "state",
            "status",
            "rejection_reason",
            "images",
            "primary_image",
            "image_urls",
            "submit_for_approval",
            "created_at",
        )
        read_only_fields = ("business", "slug", "status", "rejection_reason", "created_at")

    def get_primary_image(self, obj):
        img = obj.images.order_by("-is_primary", "id").first()
        return img.image_url if img else "/images/placeholders/b2b.png"


class QuotationSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.company_name", read_only=True)

    class Meta:
        model = Quotation
        fields = (
            "id",
            "request",
            "supplier",
            "supplier_name",
            "unit_price",
            "total_price",
            "delivery_timeline",
            "terms",
            "status",
            "created_at",
        )
        read_only_fields = ("supplier", "status", "created_at")


class QuotationRequestSerializer(serializers.ModelSerializer):
    buyer_name = serializers.CharField(source="buyer.full_name", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    company_name = serializers.CharField(source="listing.business.company_name", read_only=True)
    quotations = QuotationSerializer(many=True, read_only=True)

    class Meta:
        model = QuotationRequest
        fields = (
            "id",
            "buyer",
            "buyer_name",
            "listing",
            "listing_title",
            "company_name",
            "quantity",
            "target_price",
            "delivery_city",
            "requirements",
            "status",
            "quotations",
            "created_at",
        )
        read_only_fields = ("buyer", "status", "created_at")


class B2BEnquirySerializer(serializers.ModelSerializer):
    buyer_name = serializers.CharField(source="buyer.full_name", read_only=True)
    company_name = serializers.CharField(source="business.company_name", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)

    class Meta:
        model = B2BEnquiry
        fields = (
            "id",
            "buyer",
            "buyer_name",
            "business",
            "company_name",
            "listing",
            "listing_title",
            "subject",
            "message",
            "quantity",
            "status",
            "supplier_reply",
            "created_at",
        )
        read_only_fields = ("buyer", "status", "supplier_reply", "created_at")
