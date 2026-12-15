import uuid

from django.db import transaction
from django.db.models import Avg, Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user
from apps.services.models import (
    ProviderAvailability,
    Service,
    ServiceBooking,
    ServiceCategory,
    ServiceProvider,
    ServiceReview,
)
from apps.services.serializers import (
    ProviderAvailabilitySerializer,
    ServiceBookingSerializer,
    ServiceCategorySerializer,
    ServiceProviderSerializer,
    ServiceReviewSerializer,
    ServiceSerializer,
)


class ServiceCategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = ServiceCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return ServiceCategory.objects.filter(is_active=True)


class ServiceProviderViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceProviderSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            return ServiceProvider.objects.filter(user=user).prefetch_related("service_areas", "availability_slots")
        if IsAdminOrModerator().has_permission(self.request, self):
            qs = ServiceProvider.objects.all()
        else:
            qs = ServiceProvider.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        qs = qs.prefetch_related("service_areas", "availability_slots")
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(city__icontains=city)
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(business_name__icontains=search) | Q(bio__icontains=search))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        existing = ServiceProvider.objects.filter(user=request.user).first()
        if existing:
            serializer = self.get_serializer(existing, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            provider = serializer.save(status=ApprovalStatus.PENDING_REVIEW, is_verified=False)
        else:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            base_slug = slugify(serializer.validated_data["business_name"])[:160] or "provider"
            provider = serializer.save(
                user=request.user,
                slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(
                code="service_provider", defaults={"name": "Service Provider", "requires_verification": True}
            )
            UserRole.objects.get_or_create(user=request.user, role=role, defaults={"status": UserRole.Status.PENDING})

        upsert_submission(
            user=request.user,
            module="services",
            target_type="service_provider",
            target_id=provider.id,
            title_snapshot=f"Provider: {provider.business_name}",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(ServiceProviderSerializer(provider).data, status=status.HTTP_201_CREATED)


class ProviderAvailabilityView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ProviderAvailabilitySerializer
    pagination_class = None

    def get_queryset(self):
        provider = get_object_or_404(ServiceProvider, user=self.request.user)
        return ProviderAvailability.objects.filter(provider=provider)

    def perform_create(self, serializer):
        provider = get_object_or_404(ServiceProvider, user=self.request.user)
        serializer.save(provider=provider)


class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            qs = Service.objects.filter(provider__user=user)
        elif IsAdminOrModerator().has_permission(self.request, self):
            qs = Service.objects.all()
        else:
            qs = Service.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        qs = qs.select_related("provider", "category")
        params = self.request.query_params
        if params.get("category"):
            qs = qs.filter(category__slug=params["category"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("max_price"):
            qs = qs.filter(base_price__lte=params["max_price"])
        if params.get("min_rating"):
            qs = qs.filter(rating_avg__gte=params["min_rating"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q) | Q(provider__business_name__icontains=q))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        provider = ServiceProvider.objects.filter(user=request.user).first()
        if not provider:
            raise ValidationError("Please register as a Service Provider first.")
        if provider.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your Service Provider profile is pending admin verification.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", True)
        base_slug = slugify(serializer.validated_data["title"])[:180] or "service"
        target_status = ApprovalStatus.PENDING_REVIEW if submit_flag else ApprovalStatus.DRAFT
        service = serializer.save(
            provider=provider,
            slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
            status=target_status,
        )
        upsert_submission(
            user=request.user,
            module="services",
            target_type="service",
            target_id=service.id,
            title_snapshot=service.title,
            status=target_status,
        )
        return Response(ServiceSerializer(service).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.provider.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("Not authorized to edit this service.")
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", None)
        service = serializer.save()
        if submit_flag is True or service.status in PUBLIC_LISTING_STATUSES:
            service.status = ApprovalStatus.PENDING_REVIEW
            service.save(update_fields=["status", "updated_at"])
            upsert_submission(
                user=service.provider.user,
                module="services",
                target_type="service",
                target_id=service.id,
                title_snapshot=service.title,
                status=ApprovalStatus.PENDING_REVIEW,
            )
        return Response(ServiceSerializer(service).data)


class ServiceBookingListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ServiceBookingSerializer

    def get_queryset(self):
        role = self.request.query_params.get("role", "customer")
        if role == "provider":
            return ServiceBooking.objects.filter(provider__user=self.request.user).select_related("service", "customer", "provider")
        return ServiceBooking.objects.filter(customer=self.request.user).select_related("service", "customer", "provider")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        service_id = request.data.get("service")
        service = get_object_or_404(Service, pk=service_id, status__in=PUBLIC_LISTING_STATUSES)
        if service.provider.user_id == request.user.id:
            raise ValidationError("You cannot book your own service.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = serializer.save(
            booking_number=f"BK-{uuid.uuid4().hex[:10].upper()}",
            customer=request.user,
            provider=service.provider,
            quoted_price=service.base_price,
        )
        notify_user(
            service.provider.user,
            category="services",
            title=f"New Booking Request: {service.title}",
            message=f"{request.user.full_name} requested a booking on {booking.booking_date} ({booking.time_slot}).",
            link="/dashboard/bookings",
        )
        return Response(ServiceBookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class ServiceBookingActionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        booking = get_object_or_404(ServiceBooking, pk=pk)
        action_name = request.data.get("action")
        if action_name == "cancel":
            if booking.customer_id != request.user.id:
                raise PermissionDenied("Only the customer can cancel this booking.")
            if booking.status in (ServiceBooking.Status.COMPLETED, ServiceBooking.Status.CANCELLED):
                raise ValidationError("This booking cannot be cancelled.")
            booking.status = ServiceBooking.Status.CANCELLED
            booking.save(update_fields=["status", "updated_at"])
        elif action_name in ("accept", "reject", "in_progress", "complete"):
            if booking.provider.user_id != request.user.id:
                raise PermissionDenied("Only the service provider can update this booking.")
            map_status = {
                "accept": ServiceBooking.Status.ACCEPTED,
                "reject": ServiceBooking.Status.REJECTED,
                "in_progress": ServiceBooking.Status.IN_PROGRESS,
                "complete": ServiceBooking.Status.COMPLETED,
            }
            booking.status = map_status[action_name]
            booking.save(update_fields=["status", "updated_at"])
            notify_user(
                booking.customer,
                category="services",
                title=f"Booking {booking.status.replace('_', ' ').title()}",
                message=f"Your booking {booking.booking_number} for {booking.service.title} is now {booking.status}.",
                link="/dashboard/bookings",
            )
        else:
            raise ValidationError("Invalid booking action.")
        return Response(ServiceBookingSerializer(booking).data)


class ServiceReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ServiceReviewSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return ServiceReview.objects.filter(service_id=self.kwargs["service_id"]).select_related("user")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        service = get_object_or_404(Service, pk=self.kwargs["service_id"])
        booking_id = request.data.get("booking")
        booking = get_object_or_404(
            ServiceBooking,
            pk=booking_id,
            customer=request.user,
            service=service,
            status__in=[ServiceBooking.Status.ACCEPTED, ServiceBooking.Status.COMPLETED],
        )
        if hasattr(booking, "review"):
            raise ValidationError("You have already reviewed this booking.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(service=service, provider=service.provider, booking=booking, user=request.user)
        agg = service.reviews.aggregate(avg=Avg("rating"))
        service.rating_avg = round(agg["avg"] or 0, 2)
        service.review_count = service.reviews.count()
        service.save(update_fields=["rating_avg", "review_count"])
        p_agg = service.provider.reviews.aggregate(avg=Avg("rating"))
        service.provider.rating_avg = round(p_agg["avg"] or 0, 2)
        service.provider.review_count = service.provider.reviews.count()
        service.provider.save(update_fields=["rating_avg", "review_count"])
        return Response(ServiceReviewSerializer(review).data, status=status.HTTP_201_CREATED)
