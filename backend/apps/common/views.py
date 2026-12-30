from django.core.cache import cache
from django.db import connection
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.models import PUBLIC_LISTING_STATUSES, Report, SupportTicket
from apps.common.permissions import IsAdminOrModerator
from apps.common.uploads import store_uploaded_file


class SupportTicketSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = SupportTicket
        fields = (
            "id",
            "user",
            "user_name",
            "module",
            "subject",
            "message",
            "status",
            "priority",
            "admin_reply",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("user", "status", "admin_reply", "created_at", "updated_at")


class ReportSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source="reporter.full_name", read_only=True)

    class Meta:
        model = Report
        fields = (
            "id",
            "reporter",
            "reporter_name",
            "module",
            "target_type",
            "target_id",
            "reason",
            "details",
            "status",
            "resolution_note",
            "created_at",
        )
        read_only_fields = ("reporter", "status", "resolution_note", "created_at")


class HealthCheckView(APIView):
    """Health & readiness endpoint for load balancers/uptime monitors; verifies DB and cache."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = []

    def get(self, request):
        from django.conf import settings
        from django.utils import timezone

        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            db_status = "connected"
        except Exception:
            return Response(
                {
                    "status": "error",
                    "service": "DealBay API",
                    "database": "unreachable",
                    "timestamp": timezone.now().isoformat(),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if getattr(settings, "USE_REDIS", False):
            try:
                probe_key = "dealbay:health:ping"
                cache.set(probe_key, "1", timeout=10)
                cache_status = "connected" if cache.get(probe_key) == "1" else "degraded"
            except Exception:
                cache_status = "degraded"
        else:
            cache_status = "locmem"

        overall = "ok" if cache_status in ("connected", "locmem") else "degraded"
        return Response(
            {
                "status": overall,
                "service": "DealBay API",
                "version": "1.0.0",
                "database": db_status,
                "cache": cache_status,
                "timestamp": timezone.now().isoformat(),
            }
        )


class FileUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file_obj = request.FILES.get("file")
        folder = request.data.get("folder", "general")
        kind = request.data.get("kind", "image")
        url = store_uploaded_file(file_obj, folder=folder, kind=kind)
        return Response({"url": url}, status=status.HTTP_201_CREATED)


class SupportTicketListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = SupportTicketSerializer

    def get_queryset(self):
        if IsAdminOrModerator().has_permission(self.request, self):
            return SupportTicket.objects.select_related("user").all()
        return SupportTicket.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class SupportTicketReplyView(APIView):
    permission_classes = [IsAdminOrModerator]

    def post(self, request, pk):
        ticket = get_object_or_404(SupportTicket, pk=pk)
        reply = (request.data.get("admin_reply") or "").strip()
        new_status = request.data.get("status", SupportTicket.Status.RESOLVED)
        if not reply:
            raise ValidationError("admin_reply is required.")
        ticket.admin_reply = reply
        ticket.status = new_status
        ticket.assigned_to = request.user
        ticket.save()
        return Response(SupportTicketSerializer(ticket).data)


class ReportListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ReportSerializer

    def get_queryset(self):
        if IsAdminOrModerator().has_permission(self.request, self):
            return Report.objects.select_related("reporter").all()
        return Report.objects.filter(reporter=self.request.user)

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)


class ReportResolveView(APIView):
    permission_classes = [IsAdminOrModerator]

    def post(self, request, pk):
        report = get_object_or_404(Report, pk=pk)
        new_status = request.data.get("status", Report.Status.ACTION_TAKEN)
        note = request.data.get("resolution_note", "")
        report.status = new_status
        report.resolution_note = note
        report.resolved_by = request.user
        report.save()
        return Response(ReportSerializer(report).data)


class GlobalSearchView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        city = (request.query_params.get("city") or "").strip()
        module_filter = (request.query_params.get("module") or "all").strip().lower()

        from apps.b2b.models import B2BListing, BusinessProfile
        from apps.b2b.serializers import B2BListingSerializer, BusinessProfileSerializer
        from apps.classifieds.models import ClassifiedAd
        from apps.classifieds.serializers import ClassifiedAdSerializer
        from apps.education.models import Course
        from apps.education.serializers import CourseSerializer
        from apps.jobs.models import Job
        from apps.jobs.serializers import JobSerializer
        from apps.matrimony.models import MatrimonyProfile
        from apps.matrimony.serializers import MatrimonyPublicSerializer
        from apps.services.models import Service
        from apps.services.serializers import ServiceSerializer
        from apps.shopping.models import Product
        from apps.shopping.serializers import ProductSerializer

        results = {}

        if module_filter in ("all", "shopping"):
            qs = Product.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_deleted=False)
            if q:
                qs = qs.filter(Q(title__icontains=q) | Q(brand__icontains=q) | Q(description__icontains=q))
            if city:
                qs = qs.filter(city__icontains=city)
            results["shopping"] = ProductSerializer(qs[:8], many=True, context={"request": request}).data

        if module_filter in ("all", "classifieds"):
            c_qs = ClassifiedAd.objects.select_related("category", "owner").filter(status=ClassifiedAd.Status.ACTIVE)
            if q:
                c_qs = c_qs.filter(
                    Q(title__icontains=q) | Q(description__icontains=q) | Q(category__name__icontains=q)
                )
            if city:
                c_qs = c_qs.filter(Q(city__icontains=city) | Q(location__icontains=city))
            results["classifieds"] = ClassifiedAdSerializer(
                c_qs[:8],
                many=True,
                context={"mask_phone": not request.user.is_authenticated},
            ).data

        if module_filter in ("all", "b2b"):
            b_qs = BusinessProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
            l_qs = B2BListing.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
            if q:
                b_qs = b_qs.filter(Q(company_name__icontains=q) | Q(industry__icontains=q) | Q(description__icontains=q))
                l_qs = l_qs.filter(Q(title__icontains=q) | Q(description__icontains=q))
            if city:
                b_qs = b_qs.filter(city__icontains=city)
                l_qs = l_qs.filter(city__icontains=city)
            results["b2b_businesses"] = BusinessProfileSerializer(b_qs[:6], many=True).data
            results["b2b_listings"] = B2BListingSerializer(l_qs[:6], many=True).data

        if module_filter in ("all", "jobs"):
            qs = Job.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_active=True)
            if q:
                qs = qs.filter(Q(title__icontains=q) | Q(skills_required__icontains=q) | Q(description__icontains=q))
            if city:
                qs = qs.filter(city__icontains=city)
            results["jobs"] = JobSerializer(qs[:8], many=True).data

        if module_filter in ("all", "matrimony"):
            qs = MatrimonyProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_public_preview=True)
            if q:
                qs = qs.filter(Q(occupation__icontains=q) | Q(education__icontains=q) | Q(city__icontains=q))
            if city:
                qs = qs.filter(city__icontains=city)
            results["matrimony"] = MatrimonyPublicSerializer(qs[:6], many=True, context={"request": request}).data

        if module_filter in ("all", "services"):
            qs = Service.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
            if q:
                qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q))
            if city:
                qs = qs.filter(city__icontains=city)
            results["services"] = ServiceSerializer(qs[:8], many=True).data

        if module_filter in ("all", "education"):
            qs = Course.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
            if q:
                qs = qs.filter(Q(title__icontains=q) | Q(subtitle__icontains=q) | Q(description__icontains=q))
            results["education"] = CourseSerializer(qs[:8], many=True).data

        return Response({"query": q, "city": city, "results": results})


class HomepageAggregateView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        cache_key = "dealbay:homepage:aggregate"
        cached = cache.get(cache_key)
        if cached is not None:
            return Response(cached)

        from apps.advertisements.models import Advertisement
        from apps.advertisements.views import AdvertisementSerializer
        from apps.b2b.models import BusinessProfile
        from apps.b2b.serializers import BusinessProfileSerializer
        from apps.classifieds.models import ClassifiedAd
        from apps.classifieds.serializers import ClassifiedAdSerializer
        from apps.education.models import Course
        from apps.education.serializers import CourseSerializer
        from apps.jobs.models import Job
        from apps.jobs.serializers import JobSerializer
        from apps.matrimony.models import MatrimonyProfile
        from apps.matrimony.serializers import MatrimonyPublicSerializer
        from apps.services.models import Service
        from apps.services.serializers import ServiceSerializer
        from apps.shopping.models import Product, ProductCategory
        from apps.shopping.serializers import ProductCategorySerializer, ProductSerializer

        products = Product.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_deleted=False)[:8]
        classifieds = ClassifiedAd.objects.select_related("category", "owner").filter(
            status=ClassifiedAd.Status.ACTIVE
        )[:8]
        categories = ProductCategory.objects.filter(is_active=True)[:8]
        businesses = BusinessProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)[:6]
        jobs = Job.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_active=True)[:6]
        matrimony = MatrimonyProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_public_preview=True)[:6]
        services = Service.objects.filter(status__in=PUBLIC_LISTING_STATUSES)[:6]
        courses = Course.objects.filter(status__in=PUBLIC_LISTING_STATUSES)[:6]
        ads = Advertisement.objects.filter(status__in=PUBLIC_LISTING_STATUSES)[:6]

        payload = {
            "popular_categories": ProductCategorySerializer(categories, many=True).data,
            "trending_products": ProductSerializer(products, many=True, context={"request": request}).data,
            "latest_classifieds": ClassifiedAdSerializer(classifieds, many=True, context={"mask_phone": True}).data,
            "featured_businesses": BusinessProfileSerializer(businesses, many=True).data,
            "latest_jobs": JobSerializer(jobs, many=True).data,
            "featured_matrimony": MatrimonyPublicSerializer(matrimony, many=True, context={"request": request}).data,
            "popular_services": ServiceSerializer(services, many=True).data,
            "trending_courses": CourseSerializer(courses, many=True).data,
            "advertisements": AdvertisementSerializer(ads, many=True).data,
        }
        cache.set(cache_key, payload, timeout=60)
        return Response(payload)
