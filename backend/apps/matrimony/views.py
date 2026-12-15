import uuid

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.matrimony.models import (
    MatrimonyInterest,
    MatrimonyPhoto,
    MatrimonyPreference,
    MatrimonyProfile,
    ProfileBlock,
    ProfileReport,
)
from apps.matrimony.serializers import (
    MatrimonyInterestSerializer,
    MatrimonyProfileWriteSerializer,
    MatrimonyPublicSerializer,
    ProfileReportSerializer,
)
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user


class MatrimonyProfileViewSet(viewsets.ModelViewSet):
    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return MatrimonyProfileWriteSerializer
        return MatrimonyPublicSerializer

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            return MatrimonyProfile.objects.filter(user=user).prefetch_related("photos", "preferences")

        if IsAdminOrModerator().has_permission(self.request, self):
            qs = MatrimonyProfile.objects.all()
        else:
            qs = MatrimonyProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
            if not user.is_authenticated:
                qs = qs.filter(is_public_preview=True)
            else:
                blocked_by_me = ProfileBlock.objects.filter(blocker=user).values_list("blocked_user_id", flat=True)
                blocked_me = ProfileBlock.objects.filter(blocked_user=user).values_list("blocker_id", flat=True)
                qs = qs.exclude(user_id__in=list(blocked_by_me) + list(blocked_me))

        qs = qs.prefetch_related("photos", "preferences")
        params = self.request.query_params
        if params.get("gender"):
            qs = qs.filter(gender=params["gender"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("education"):
            qs = qs.filter(education__icontains=params["education"])
        if params.get("occupation"):
            qs = qs.filter(occupation__icontains=params["occupation"])
        if params.get("min_age"):
            qs = qs.filter(age__gte=params["min_age"])
        if params.get("max_age"):
            qs = qs.filter(age__lte=params["max_age"])
        if params.get("mother_tongue"):
            qs = qs.filter(mother_tongue__icontains=params["mother_tongue"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(
                Q(display_name__icontains=q)
                | Q(occupation__icontains=q)
                | Q(education__icontains=q)
                | Q(city__icontains=q)
            )
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        existing = MatrimonyProfile.objects.filter(user=request.user).first()
        serializer = MatrimonyProfileWriteSerializer(existing, data=request.data, partial=bool(existing))
        serializer.is_valid(raise_exception=True)
        prefs_data = serializer.validated_data.pop("preferences", None)
        photo_urls = serializer.validated_data.pop("photo_urls", None)

        if existing:
            profile = serializer.save(status=ApprovalStatus.PENDING_REVIEW)
        else:
            profile = serializer.save(
                user=request.user,
                profile_code=f"DBM-{uuid.uuid4().hex[:6].upper()}",
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(
                code="matrimony_member", defaults={"name": "Matrimony Member", "requires_verification": False}
            )
            UserRole.objects.get_or_create(
                user=request.user, role=role, defaults={"status": UserRole.Status.APPROVED}
            )

        if prefs_data:
            MatrimonyPreference.objects.update_or_create(profile=profile, defaults=prefs_data)
        if photo_urls is not None:
            profile.photos.all().delete()
            for idx, url in enumerate(photo_urls):
                MatrimonyPhoto.objects.create(
                    profile=profile, image_url=url, is_primary=(idx == 0), is_approved=False
                )

        upsert_submission(
            user=request.user,
            module="matrimony",
            target_type="matrimony_profile",
            target_id=profile.id,
            title_snapshot=f"Matrimony: {profile.display_name} ({profile.profile_code})",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(
            MatrimonyPublicSerializer(profile, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("You cannot edit another user's matrimonial profile.")
        serializer = MatrimonyProfileWriteSerializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        prefs_data = serializer.validated_data.pop("preferences", None)
        photo_urls = serializer.validated_data.pop("photo_urls", None)
        profile = serializer.save(status=ApprovalStatus.PENDING_REVIEW)
        if prefs_data:
            MatrimonyPreference.objects.update_or_create(profile=profile, defaults=prefs_data)
        if photo_urls is not None:
            profile.photos.all().delete()
            for idx, url in enumerate(photo_urls):
                MatrimonyPhoto.objects.create(profile=profile, image_url=url, is_primary=(idx == 0), is_approved=False)
        upsert_submission(
            user=profile.user,
            module="matrimony",
            target_type="matrimony_profile",
            target_id=profile.id,
            title_snapshot=f"Matrimony: {profile.display_name} ({profile.profile_code})",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(MatrimonyPublicSerializer(profile, context={"request": request}).data)


class MatrimonyInterestListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = MatrimonyInterestSerializer

    def get_queryset(self):
        my_profile = MatrimonyProfile.objects.filter(user=self.request.user).first()
        if not my_profile:
            return MatrimonyInterest.objects.none()
        direction = self.request.query_params.get("direction", "all")
        qs = MatrimonyInterest.objects.select_related("sender", "recipient")
        if direction == "sent":
            return qs.filter(sender=my_profile)
        if direction == "received":
            return qs.filter(recipient=my_profile)
        if direction == "matches":
            return qs.filter(Q(sender=my_profile) | Q(recipient=my_profile), status=MatrimonyInterest.Status.ACCEPTED)
        return qs.filter(Q(sender=my_profile) | Q(recipient=my_profile))

    def create(self, request, *args, **kwargs):
        sender_profile = MatrimonyProfile.objects.filter(user=request.user).first()
        if not sender_profile:
            raise ValidationError("Create your matrimonial profile before sending interests.")
        if sender_profile.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your matrimonial profile must be approved before sending interests.")

        recipient_id = request.data.get("recipient")
        recipient = get_object_or_404(MatrimonyProfile, pk=recipient_id, status__in=PUBLIC_LISTING_STATUSES)
        if recipient.id == sender_profile.id:
            raise ValidationError("Cannot send interest to your own profile.")
        if ProfileBlock.objects.filter(
            Q(blocker=request.user, blocked_user=recipient.user)
            | Q(blocker=recipient.user, blocked_user=request.user)
        ).exists():
            raise PermissionDenied("Action blocked due to privacy preferences.")

        interest, created = MatrimonyInterest.objects.get_or_create(
            sender=sender_profile,
            recipient=recipient,
            defaults={"message": request.data.get("message", "")},
        )
        if not created:
            raise ValidationError("You have already sent an interest to this profile.")

        notify_user(
            recipient.user,
            category="matrimony",
            title="New Matrimony Interest",
            message=f"{sender_profile.display_name} ({sender_profile.city}) expressed interest in your profile.",
            link="/dashboard/interests",
        )
        return Response(
            MatrimonyInterestSerializer(interest, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class MatrimonyInterestDecisionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        interest = get_object_or_404(MatrimonyInterest, pk=pk)
        decision = request.data.get("decision")
        if decision in ("accept", "reject"):
            if interest.recipient.user_id != request.user.id:
                raise PermissionDenied("Only the recipient can accept or reject an interest.")
            interest.status = (
                MatrimonyInterest.Status.ACCEPTED if decision == "accept" else MatrimonyInterest.Status.REJECTED
            )
            interest.save(update_fields=["status", "updated_at"])
            notify_user(
                interest.sender.user,
                category="matrimony",
                title=f"Interest {interest.status.title()}",
                message=f"{interest.recipient.display_name} {interest.status} your matrimonial interest.",
                link="/dashboard/interests",
            )
        elif decision == "withdraw":
            if interest.sender.user_id != request.user.id:
                raise PermissionDenied("Only the sender can withdraw an interest.")
            interest.status = MatrimonyInterest.Status.WITHDRAWN
            interest.save(update_fields=["status", "updated_at"])
        else:
            raise ValidationError("decision must be 'accept', 'reject', or 'withdraw'.")
        return Response(MatrimonyInterestSerializer(interest, context={"request": request}).data)


class ProfileBlockView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        profile_id = request.data.get("profile_id")
        profile = get_object_or_404(MatrimonyProfile, pk=profile_id)
        if profile.user_id == request.user.id:
            raise ValidationError("Cannot block yourself.")
        ProfileBlock.objects.get_or_create(
            blocker=request.user,
            blocked_user=profile.user,
            defaults={"reason": request.data.get("reason", "")},
        )
        return Response({"message": "Profile blocked."})


class ProfileReportView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ProfileReportSerializer

    def get_queryset(self):
        if IsAdminOrModerator().has_permission(self.request, self):
            return ProfileReport.objects.select_related("reported_profile", "reporter").all()
        return ProfileReport.objects.filter(reporter=self.request.user)

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)
