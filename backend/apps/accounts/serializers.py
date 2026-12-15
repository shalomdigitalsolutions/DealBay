from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import (
    Role,
    User,
    UserAddress,
    UserDocument,
    UserProfile,
    UserRole,
    UserSession,
    normalize_indian_mobile,
)
from apps.accounts.services import create_otp_verification, setup_new_user


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ("id", "code", "name", "description", "requires_verification")


class UserRoleSerializer(serializers.ModelSerializer):
    role_code = serializers.CharField(source="role.code", read_only=True)
    role_name = serializers.CharField(source="role.name", read_only=True)
    requires_verification = serializers.BooleanField(source="role.requires_verification", read_only=True)

    class Meta:
        model = UserRole
        fields = ("id", "role_code", "role_name", "requires_verification", "status", "notes", "approved_at", "created_at")


class UserProfileSerializer(serializers.ModelSerializer):
    completion_percentage = serializers.IntegerField(read_only=True)

    class Meta:
        model = UserProfile
        fields = (
            "avatar_url",
            "bio",
            "gender",
            "date_of_birth",
            "city",
            "state",
            "pincode",
            "preferred_language",
            "completion_percentage",
        )


class UserSummarySerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    roles = UserRoleSerializer(source="user_roles", many=True, read_only=True)
    approved_roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "mobile",
            "full_name",
            "is_staff",
            "is_superuser",
            "email_verified",
            "mobile_verified",
            "is_verified",
            "is_suspended",
            "created_at",
            "profile",
            "roles",
            "approved_roles",
        )
        read_only_fields = fields

    def get_approved_roles(self, obj):
        return obj.approved_role_codes()


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    mobile = serializers.CharField(max_length=15)
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)
    accept_terms = serializers.BooleanField()

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_mobile(self, value):
        mobile = normalize_indian_mobile(value)
        if len(mobile) != 10 or not mobile.isdigit() or mobile[0] not in "6789":
            raise serializers.ValidationError("Enter a valid 10-digit Indian mobile number.")
        if User.objects.filter(mobile=mobile).exists():
            raise serializers.ValidationError("An account with this mobile number already exists.")
        return mobile

    def validate(self, attrs):
        if not attrs.get("accept_terms"):
            raise serializers.ValidationError({"accept_terms": "You must accept the Terms and Privacy Policy."})
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"],
            mobile=validated_data["mobile"],
            full_name=validated_data["full_name"],
            password=validated_data["password"],
            accepted_terms_at=timezone.now(),
        )
        setup_new_user(user)
        _, otp = create_otp_verification(user, "email", user.email)
        self._dev_otp = otp
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)


class VerifyAccountSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    verification_type = serializers.ChoiceField(choices=["email", "mobile"], default="email")
    otp = serializers.CharField(max_length=10)


class ResendOTPSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    verification_type = serializers.ChoiceField(choices=["email", "mobile", "password_reset"], default="email")


class ForgotPasswordSerializer(serializers.Serializer):
    identifier = serializers.CharField()


class ResetPasswordSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    otp = serializers.CharField(max_length=10)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["new_password"])
        return attrs


class ProfileUpdateSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", required=False, max_length=150)

    class Meta:
        model = UserProfile
        fields = (
            "full_name",
            "avatar_url",
            "bio",
            "gender",
            "date_of_birth",
            "city",
            "state",
            "pincode",
            "preferred_language",
        )

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", None)
        if user_data and "full_name" in user_data:
            instance.user.full_name = user_data["full_name"].strip()
            instance.user.save(update_fields=["full_name", "updated_at"])
        return super().update(instance, validated_data)


class UserAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserAddress
        fields = (
            "id",
            "label",
            "full_name",
            "phone",
            "address_line1",
            "address_line2",
            "landmark",
            "city",
            "state",
            "pincode",
            "is_default",
            "created_at",
        )

    def validate_pincode(self, value):
        digits = value.strip()
        if len(digits) != 6 or not digits.isdigit():
            raise serializers.ValidationError("Enter a valid 6-digit Indian PIN code.")
        return digits

    def create(self, validated_data):
        user = self.context["request"].user
        if validated_data.get("is_default"):
            UserAddress.objects.filter(user=user, is_default=True).update(is_default=False)
        return UserAddress.objects.create(user=user, **validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            UserAddress.objects.filter(user=instance.user, is_default=True).exclude(pk=instance.pk).update(is_default=False)
        return super().update(instance, validated_data)


class UserDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserDocument
        fields = (
            "id",
            "document_type",
            "document_number_masked",
            "file_url",
            "status",
            "review_notes",
            "created_at",
        )
        read_only_fields = ("status", "review_notes", "created_at")


class RoleRequestSerializer(serializers.Serializer):
    role_code = serializers.ChoiceField(
        choices=[
            "customer",
            "seller",
            "business_buyer",
            "supplier",
            "job_seeker",
            "employer",
            "matrimony_member",
            "service_provider",
            "instructor",
        ]
    )
    notes = serializers.CharField(required=False, allow_blank=True, max_length=500)


class UserSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSession
        fields = ("id", "device_info", "ip_address", "last_active_at", "is_active", "created_at")
