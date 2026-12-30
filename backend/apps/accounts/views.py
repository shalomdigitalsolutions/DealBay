from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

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
from apps.accounts.serializers import (
    ForgotPasswordSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResendOTPSerializer,
    ResetPasswordSerializer,
    RoleRequestSerializer,
    RoleSerializer,
    UserAddressSerializer,
    UserDocumentSerializer,
    UserRoleSerializer,
    UserSessionSerializer,
    UserSummarySerializer,
    VerifyAccountSerializer,
)
from apps.accounts.services import create_otp_verification, ensure_default_roles, verify_otp_code


def _find_user_by_identifier(identifier: str):
    cleaned = identifier.strip()
    mobile = normalize_indian_mobile(cleaned)
    return User.objects.filter(
        Q(email__iexact=cleaned) | Q(mobile=mobile),
        is_deleted=False,
    ).first()


def _revoke_all_user_tokens(user: User) -> int:
    """Blacklist all outstanding JWT refresh tokens and deactivate recorded sessions for a user."""
    revoked = 0
    try:
        from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

        for token in OutstandingToken.objects.filter(user=user):
            _, created = BlacklistedToken.objects.get_or_create(token=token)
            if created:
                revoked += 1
    except Exception:
        pass
    UserSession.objects.filter(user=user, is_active=True).update(is_active=False)
    return revoked


def _issue_tokens_for_user(user: User, request) -> dict:
    refresh = RefreshToken.for_user(user)
    jti = str(refresh.get("jti", ""))
    ip = request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")[0].strip() or request.META.get("REMOTE_ADDR")
    ua = request.META.get("HTTP_USER_AGENT", "")[:250]
    UserSession.objects.create(user=user, refresh_jti=jti, device_info=ua, ip_address=ip or None)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = _issue_tokens_for_user(user, request)
        payload = {
            "message": "Registration successful. Please verify your account using the OTP sent to your email.",
            "user": UserSummarySerializer(user).data,
            "tokens": tokens,
        }
        if settings.DEBUG:
            payload["dev_verification_otp"] = getattr(serializer, "_dev_otp", None)
        return Response(payload, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"]
        password = serializer.validated_data["password"]

        user = _find_user_by_identifier(identifier)
        if not user or not user.check_password(password):
            return Response(
                {"detail": "Invalid email/mobile number or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            return Response({"detail": "This account has been deactivated."}, status=status.HTTP_403_FORBIDDEN)
        if user.is_suspended:
            reason = user.suspension_reason or "Account suspended by platform moderation."
            return Response({"detail": reason}, status=status.HTTP_403_FORBIDDEN)

        tokens = _issue_tokens_for_user(user, request)
        return Response(
            {
                "message": "Login successful.",
                "user": UserSummarySerializer(user).data,
                "tokens": tokens,
            }
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                jti = str(token.get("jti", ""))
                token.blacklist()
                if jti:
                    UserSession.objects.filter(user=request.user, refresh_jti=jti).update(is_active=False)
            except Exception:
                pass
        return Response({"message": "Logged out successfully."})


class VerifyAccountView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifyAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = _find_user_by_identifier(serializer.validated_data["identifier"])
        if not user:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        ok = verify_otp_code(
            user,
            serializer.validated_data["verification_type"],
            serializer.validated_data["otp"],
        )
        if not ok:
            return Response({"detail": "Invalid or expired verification code."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            {
                "message": "Account verified successfully.",
                "user": UserSummarySerializer(user).data,
            }
        )


class ResendOTPView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ResendOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = _find_user_by_identifier(serializer.validated_data["identifier"])
        if not user:
            return Response({"message": "If an account exists, a verification code has been sent."})
        kind = serializer.validated_data["verification_type"]
        target = user.mobile if kind == "mobile" else user.email
        _, otp = create_otp_verification(user, kind, target)
        payload = {"message": "Verification code sent."}
        if settings.DEBUG:
            payload["dev_verification_otp"] = otp
        return Response(payload)


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = _find_user_by_identifier(serializer.validated_data["identifier"])
        payload = {"message": "If an account matches those details, a password reset OTP has been sent."}
        if user:
            _, otp = create_otp_verification(user, "password_reset", user.email)
            if settings.DEBUG:
                payload["dev_reset_otp"] = otp
        return Response(payload)


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = _find_user_by_identifier(serializer.validated_data["identifier"])
        if not user:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        ok = verify_otp_code(user, "password_reset", serializer.validated_data["otp"])
        if not ok:
            return Response({"detail": "Invalid or expired reset OTP."}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        _revoke_all_user_tokens(user)
        return Response({"message": "Password has been reset successfully. Please log in."})


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        UserProfile.objects.get_or_create(user=request.user)
        return Response(UserSummarySerializer(request.user).data)


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ProfileUpdateSerializer

    def get_object(self):
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        return profile

    def retrieve(self, request, *args, **kwargs):
        self.get_object()
        return Response(UserSummarySerializer(request.user).data)

    def update(self, request, *args, **kwargs):
        super().update(request, *args, **kwargs)
        request.user.refresh_from_db()
        return Response(UserSummarySerializer(request.user).data)


class UserAddressViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserAddressSerializer
    pagination_class = None

    def get_queryset(self):
        return UserAddress.objects.filter(user=self.request.user)


class UserDocumentViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserDocumentSerializer
    pagination_class = None

    def get_queryset(self):
        return UserDocument.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class RoleListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = RoleSerializer
    pagination_class = None

    def get_queryset(self):
        ensure_default_roles()
        return Role.objects.exclude(code__in=["admin", "moderator", "support_staff"])


class RequestRoleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ensure_default_roles()
        serializer = RoleRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        role = Role.objects.get(code=serializer.validated_data["role_code"])
        existing = UserRole.objects.filter(user=request.user, role=role).first()
        if existing and existing.status == UserRole.Status.APPROVED:
            return Response(
                {"message": f"You already have the {role.name} role.", "role": UserRoleSerializer(existing).data}
            )
        target_status = (
            UserRole.Status.PENDING if role.requires_verification else UserRole.Status.APPROVED
        )
        approved_at = None if role.requires_verification else timezone.now()
        user_role, _ = UserRole.objects.update_or_create(
            user=request.user,
            role=role,
            defaults={
                "status": target_status,
                "notes": serializer.validated_data.get("notes", ""),
                "approved_at": approved_at,
            },
        )
        msg = (
            f"{role.name} role request submitted for admin verification."
            if role.requires_verification
            else f"{role.name} role activated on your account."
        )
        return Response({"message": msg, "role": UserRoleSerializer(user_role).data}, status=status.HTTP_201_CREATED)


class UserSessionListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserSessionSerializer
    pagination_class = None

    def get_queryset(self):
        return UserSession.objects.filter(user=self.request.user, is_active=True)[:20]


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        current = request.data.get("current_password", "")
        new_pw = request.data.get("new_password", "")
        if not request.user.check_password(current):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_pw) < 8:
            return Response({"detail": "New password must be at least 8 characters."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_pw)
        request.user.save(update_fields=["password", "updated_at"])
        _revoke_all_user_tokens(request.user)
        return Response({"message": "Password updated successfully."})


class DeactivateAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        password = request.data.get("password", "")
        if not request.user.check_password(password):
            return Response({"detail": "Password confirmation failed."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.is_active = False
        request.user.is_deleted = True
        request.user.deleted_at = timezone.now()
        request.user.save(update_fields=["is_active", "is_deleted", "deleted_at", "updated_at"])
        _revoke_all_user_tokens(request.user)
        return Response({"message": "Your account has been deactivated."})
