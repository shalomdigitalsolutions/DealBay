from django.db.models import Q
from rest_framework import serializers

from apps.matrimony.models import (
    MatrimonyInterest,
    MatrimonyPhoto,
    MatrimonyPreference,
    MatrimonyProfile,
    ProfileReport,
)


class MatrimonyPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = MatrimonyPreference
        fields = (
            "preferred_gender",
            "age_min",
            "age_max",
            "education",
            "occupation",
            "preferred_cities",
            "mother_tongue",
        )


class MatrimonyPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = MatrimonyPhoto
        fields = ("id", "image_url", "is_primary", "is_approved")


def _is_mutual_match(viewer, profile: MatrimonyProfile) -> bool:
    if not viewer or not viewer.is_authenticated:
        return False
    if viewer.id == profile.user_id:
        return True
    return MatrimonyInterest.objects.filter(status=MatrimonyInterest.Status.ACCEPTED).filter(
        Q(sender__user=viewer, recipient=profile) | Q(sender=profile, recipient__user=viewer)
    ).exists()


class MatrimonyPublicSerializer(serializers.ModelSerializer):
    """Privacy-safe serializer: never leaks contact_phone, private photos, or personal identifiers."""

    primary_photo = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    preferences = MatrimonyPreferenceSerializer(read_only=True)
    contact_phone = serializers.SerializerMethodField()
    family_details = serializers.SerializerMethodField()
    is_mutual_match = serializers.SerializerMethodField()

    class Meta:
        model = MatrimonyProfile
        fields = (
            "id",
            "profile_code",
            "display_name",
            "gender",
            "age",
            "height_cm",
            "marital_status",
            "religion",
            "mother_tongue",
            "education",
            "occupation",
            "annual_income_range",
            "city",
            "state",
            "about_me",
            "family_details",
            "contact_phone",
            "photo_visibility",
            "is_public_preview",
            "is_demo",
            "is_verified",
            "status",
            "primary_photo",
            "photos",
            "preferences",
            "is_mutual_match",
            "user",
            "created_at",
        )

    def _can_view_photos(self, obj) -> bool:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user and user.is_authenticated and (user.id == obj.user_id or user.is_staff):
            return True
        if obj.photo_visibility == MatrimonyProfile.PhotoVisibility.PUBLIC:
            return True
        if obj.photo_visibility == MatrimonyProfile.PhotoVisibility.MEMBERS_ONLY:
            return bool(user and user.is_authenticated)
        if obj.photo_visibility == MatrimonyProfile.PhotoVisibility.ACCEPTED_ONLY:
            return _is_mutual_match(user, obj)
        return False

    def get_primary_photo(self, obj):
        if not self._can_view_photos(obj):
            return "/images/placeholders/matrimony-private.png"
        photo = obj.photos.filter(is_approved=True).order_by("-is_primary", "id").first()
        if not photo:
            photo = obj.photos.order_by("-is_primary", "id").first()
        return photo.image_url if photo else "/images/placeholders/matrimony-private.png"

    def get_photos(self, obj):
        if not self._can_view_photos(obj):
            return []
        qs = obj.photos.filter(is_approved=True)
        return MatrimonyPhotoSerializer(qs, many=True).data

    def get_family_details(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return ""
        return obj.family_details

    def get_contact_phone(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user and user.is_authenticated and (user.id == obj.user_id or (_is_mutual_match(user, obj) and obj.show_contact_to_matches)):
            return obj.contact_phone
        return ""

    def get_is_mutual_match(self, obj):
        request = self.context.get("request")
        return _is_mutual_match(getattr(request, "user", None), obj)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated or not _is_mutual_match(user, instance):
            # Only expose user id to owner or accepted match (for chat initiation)
            if not (user and user.is_authenticated and user.id == instance.user_id):
                data.pop("user", None)
        return data


class MatrimonyProfileWriteSerializer(serializers.ModelSerializer):
    preferences = MatrimonyPreferenceSerializer(required=False)
    photo_urls = serializers.ListField(
        child=serializers.CharField(max_length=500), write_only=True, required=False
    )

    class Meta:
        model = MatrimonyProfile
        fields = (
            "display_name",
            "gender",
            "age",
            "height_cm",
            "marital_status",
            "religion",
            "mother_tongue",
            "education",
            "occupation",
            "annual_income_range",
            "city",
            "state",
            "about_me",
            "family_details",
            "contact_phone",
            "show_contact_to_matches",
            "photo_visibility",
            "is_public_preview",
            "preferences",
            "photo_urls",
        )

    def validate_age(self, value):
        if value < 18 or value > 85:
            raise serializers.ValidationError("Age must be between 18 and 85.")
        return value


class MatrimonyInterestSerializer(serializers.ModelSerializer):
    sender_profile = MatrimonyPublicSerializer(source="sender", read_only=True)
    recipient_profile = MatrimonyPublicSerializer(source="recipient", read_only=True)

    class Meta:
        model = MatrimonyInterest
        fields = (
            "id",
            "sender",
            "recipient",
            "sender_profile",
            "recipient_profile",
            "message",
            "status",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("sender", "status", "created_at", "updated_at")


class ProfileReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfileReport
        fields = ("id", "reported_profile", "reason", "details", "status", "created_at")
        read_only_fields = ("status", "created_at")
