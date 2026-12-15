from rest_framework import permissions, serializers, viewsets

from apps.advertisements.models import Advertisement
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator


class AdvertisementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Advertisement
        fields = (
            "id",
            "title",
            "subtitle",
            "badge_text",
            "cta_label",
            "image_url",
            "target_url",
            "placement",
            "module",
            "status",
            "starts_at",
            "ends_at",
            "created_by",
            "created_at",
        )
        read_only_fields = ("status", "created_by", "created_at")


class AdvertisementViewSet(viewsets.ModelViewSet):
    serializer_class = AdvertisementSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if IsAdminOrModerator().has_permission(self.request, self):
            return Advertisement.objects.all()
        if user.is_authenticated and self.request.query_params.get("mine") == "1":
            return Advertisement.objects.filter(created_by=user)
        qs = Advertisement.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        placement = self.request.query_params.get("placement")
        if placement:
            qs = qs.filter(placement=placement)
        module = self.request.query_params.get("module")
        if module:
            qs = qs.filter(module__in=[module, "all"])
        return qs

    def perform_create(self, serializer):
        status_val = (
            ApprovalStatus.PUBLISHED
            if IsAdminOrModerator().has_permission(self.request, self)
            else ApprovalStatus.PENDING_REVIEW
        )
        serializer.save(created_by=self.request.user, status=status_val)
