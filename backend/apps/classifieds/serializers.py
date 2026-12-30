from django.utils.text import slugify
from rest_framework import serializers

from apps.classifieds.models import ClassifiedAd, ClassifiedCategory


class ClassifiedCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassifiedCategory
        fields = ("id", "name", "slug", "icon", "description")


class ClassifiedAdSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    primary_image = serializers.SerializerMethodField()
    seller_member_since = serializers.SerializerMethodField()
    owner_id = serializers.IntegerField(source="owner.id", read_only=True, allow_null=True)

    class Meta:
        model = ClassifiedAd
        fields = (
            "id",
            "slug",
            "title",
            "description",
            "price",
            "is_negotiable",
            "category",
            "category_name",
            "category_slug",
            "condition",
            "location",
            "city",
            "state",
            "seller_name",
            "seller_phone",
            "seller_verified",
            "seller_member_since",
            "seller_type",
            "images",
            "primary_image",
            "is_featured",
            "views_count",
            "created_at",
            "status",
            "rejection_reason",
            "expires_at",
            "owner_id",
        )
        read_only_fields = (
            "slug",
            "seller_verified",
            "views_count",
            "created_at",
            "status",
            "rejection_reason",
            "expires_at",
            "owner_id",
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get("mask_phone"):
            raw = "".join(ch for ch in str(data.get("seller_phone") or "") if ch.isdigit())
            data["seller_phone"] = f"{raw[:2]}••••••{raw[-2:]}" if len(raw) >= 4 else "••••••••••"
        return data

    def get_primary_image(self, obj) -> str:
        return obj.primary_image

    def get_seller_member_since(self, obj) -> str:
        if obj.owner and obj.owner.created_at:
            return str(obj.owner.created_at.year)
        return str(obj.created_at.year)

    def validate_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value

    def validate_images(self, value):
        if value is None:
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError("Images must be a list of URLs.")
        cleaned = [str(item).strip() for item in value if str(item).strip()]
        if len(cleaned) > 5:
            raise serializers.ValidationError("You can upload at most 5 images per classified ad.")
        return cleaned

    def validate_seller_phone(self, value: str) -> str:
        digits = "".join(ch for ch in value if ch.isdigit())
        if len(digits) < 10:
            raise serializers.ValidationError("Please provide a valid 10-digit Indian mobile number.")
        return digits[-10:]

    def create(self, validated_data):
        base_slug = slugify(validated_data.get("title", "ad"))[:200] or "ad"
        slug = base_slug
        counter = 1
        while ClassifiedAd.objects.filter(slug=slug).exists():
            counter += 1
            slug = f"{base_slug}-{counter}"
        validated_data["slug"] = slug
        if not validated_data.get("city"):
            loc = validated_data.get("location", "")
            validated_data["city"] = loc.split(",")[-1].strip() or "India"
        if not validated_data.get("images"):
            validated_data["images"] = ["/images/placeholders/shopping.png"]
        return super().create(validated_data)
