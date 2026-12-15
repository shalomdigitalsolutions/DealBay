import uuid
from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole
from apps.b2b.models import (
    B2BCategory,
    B2BEnquiry,
    B2BListing,
    B2BListingImage,
    BusinessProfile,
    Quotation,
    QuotationRequest,
)
from apps.b2b.serializers import (
    B2BCategorySerializer,
    B2BEnquirySerializer,
    B2BListingSerializer,
    BusinessProfileSerializer,
    QuotationRequestSerializer,
    QuotationSerializer,
)
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user


class B2BCategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = B2BCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return B2BCategory.objects.filter(is_active=True)


class BusinessProfileViewSet(viewsets.ModelViewSet):
    serializer_class = BusinessProfileSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            return BusinessProfile.objects.filter(user=user)
        if IsAdminOrModerator().has_permission(self.request, self):
            qs = BusinessProfile.objects.all()
        else:
            qs = BusinessProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        params = self.request.query_params
        if params.get("business_type"):
            qs = qs.filter(business_type=params["business_type"])
        if params.get("industry"):
            qs = qs.filter(industry__icontains=params["industry"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(Q(company_name__icontains=q) | Q(industry__icontains=q) | Q(description__icontains=q))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        existing = BusinessProfile.objects.filter(user=request.user).first()
        if existing:
            serializer = self.get_serializer(existing, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            biz = serializer.save(status=ApprovalStatus.PENDING_REVIEW, is_verified=False)
        else:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            base_slug = slugify(serializer.validated_data["company_name"])[:160] or "business"
            biz = serializer.save(
                user=request.user,
                slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(
                code="supplier", defaults={"name": "Supplier / Manufacturer", "requires_verification": True}
            )
            UserRole.objects.get_or_create(user=request.user, role=role, defaults={"status": UserRole.Status.PENDING})

        upsert_submission(
            user=request.user,
            module="b2b",
            target_type="business_profile",
            target_id=biz.id,
            title_snapshot=f"B2B: {biz.company_name}",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(BusinessProfileSerializer(biz).data, status=status.HTTP_201_CREATED)


class B2BListingViewSet(viewsets.ModelViewSet):
    serializer_class = B2BListingSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            qs = B2BListing.objects.filter(business__user=user)
        elif IsAdminOrModerator().has_permission(self.request, self):
            qs = B2BListing.objects.all()
        else:
            qs = B2BListing.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        qs = qs.select_related("business", "category").prefetch_related("images")

        params = self.request.query_params
        if params.get("category"):
            qs = qs.filter(category__slug=params["category"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("max_moq"):
            qs = qs.filter(min_order_quantity__lte=params["max_moq"])
        if params.get("industry"):
            qs = qs.filter(business__industry__icontains=params["industry"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q) | Q(business__company_name__icontains=q))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        biz = BusinessProfile.objects.filter(user=request.user).first()
        if not biz:
            raise ValidationError("Please register your Business Profile before adding wholesale listings.")
        if biz.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your Business Profile is pending verification.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image_urls = serializer.validated_data.pop("image_urls", [])
        submit_flag = serializer.validated_data.pop("submit_for_approval", True)

        base_slug = slugify(serializer.validated_data["title"])[:180] or "b2b-product"
        target_status = ApprovalStatus.PENDING_REVIEW if submit_flag else ApprovalStatus.DRAFT
        listing = serializer.save(
            business=biz,
            slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
            status=target_status,
        )
        for idx, url in enumerate(image_urls):
            B2BListingImage.objects.create(listing=listing, image_url=url, is_primary=(idx == 0))

        upsert_submission(
            user=request.user,
            module="b2b",
            target_type="b2b_listing",
            target_id=listing.id,
            title_snapshot=listing.title,
            status=target_status,
        )
        return Response(B2BListingSerializer(listing).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.business.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("Not authorized to edit this B2B listing.")
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        image_urls = serializer.validated_data.pop("image_urls", None)
        submit_flag = serializer.validated_data.pop("submit_for_approval", None)
        listing = serializer.save()
        if image_urls is not None:
            listing.images.all().delete()
            for idx, url in enumerate(image_urls):
                B2BListingImage.objects.create(listing=listing, image_url=url, is_primary=(idx == 0))
        if submit_flag is True or listing.status in PUBLIC_LISTING_STATUSES:
            listing.status = ApprovalStatus.PENDING_REVIEW
            listing.save(update_fields=["status", "updated_at"])
            upsert_submission(
                user=listing.business.user,
                module="b2b",
                target_type="b2b_listing",
                target_id=listing.id,
                title_snapshot=listing.title,
                status=ApprovalStatus.PENDING_REVIEW,
            )
        return Response(B2BListingSerializer(listing).data)


class B2BEnquiryListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = B2BEnquirySerializer

    def get_queryset(self):
        role = self.request.query_params.get("role", "buyer")
        if role == "supplier":
            return B2BEnquiry.objects.filter(business__user=self.request.user).select_related("buyer", "business", "listing")
        return B2BEnquiry.objects.filter(
            Q(buyer=self.request.user) | Q(business__user=self.request.user)
        ).select_related("buyer", "business", "listing")

    def perform_create(self, serializer):
        enquiry = serializer.save(buyer=self.request.user)
        notify_user(
            enquiry.business.user,
            category="b2b",
            title=f"New B2B Enquiry: {enquiry.subject}",
            message=f"{self.request.user.full_name} sent an enquiry for {enquiry.business.company_name}.",
            link="/dashboard/enquiries",
        )


class B2BEnquiryReplyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        enquiry = get_object_or_404(B2BEnquiry, pk=pk, business__user=request.user)
        reply = (request.data.get("reply") or "").strip()
        if not reply:
            raise ValidationError("Reply message is required.")
        enquiry.supplier_reply = reply
        enquiry.status = "replied"
        enquiry.save(update_fields=["supplier_reply", "status", "updated_at"])
        notify_user(
            enquiry.buyer,
            category="b2b",
            title=f"Supplier Replied: {enquiry.business.company_name}",
            message=reply[:160],
            link="/dashboard/enquiries",
        )
        return Response(B2BEnquirySerializer(enquiry).data)


class QuotationRequestListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = QuotationRequestSerializer

    def get_queryset(self):
        return (
            QuotationRequest.objects.filter(
                Q(buyer=self.request.user) | Q(listing__business__user=self.request.user)
            )
            .select_related("buyer", "listing__business")
            .prefetch_related("quotations__supplier")
        )

    def perform_create(self, serializer):
        rfq = serializer.save(buyer=self.request.user)
        notify_user(
            rfq.listing.business.user,
            category="b2b",
            title=f"Quotation Requested: {rfq.listing.title}",
            message=f"Quantity: {rfq.quantity} {rfq.listing.unit_label} for {rfq.delivery_city}",
            link="/dashboard/enquiries",
        )


class SubmitQuotationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        rfq_id = request.data.get("request_id")
        rfq = get_object_or_404(QuotationRequest, pk=rfq_id)
        supplier = get_object_or_404(BusinessProfile, user=request.user)
        if rfq.listing.business_id != supplier.id:
            raise PermissionDenied("Only the supplier owning the requested listing can submit a quotation.")
        unit_price = Decimal(str(request.data.get("unit_price", "0")))
        if unit_price <= 0:
            raise ValidationError("unit_price must be greater than zero.")
        total_price = unit_price * rfq.quantity
        quotation = Quotation.objects.create(
            request=rfq,
            supplier=supplier,
            unit_price=unit_price,
            total_price=total_price,
            delivery_timeline=request.data.get("delivery_timeline", "7-10 business days"),
            terms=request.data.get("terms", ""),
        )
        rfq.status = QuotationRequest.Status.QUOTED
        rfq.save(update_fields=["status", "updated_at"])
        notify_user(
            rfq.buyer,
            category="b2b",
            title=f"New Quotation Received from {supplier.company_name}",
            message=f"Quoted ₹{unit_price}/{rfq.listing.unit_label} (Total ₹{total_price}).",
            link="/dashboard/enquiries",
        )
        return Response(QuotationSerializer(quotation).data, status=status.HTTP_201_CREATED)
