from django.core.cache import cache
from django.db.models import Count, Sum
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.models import PUBLIC_LISTING_STATUSES
from apps.common.permissions import IsAdminOrModerator


class ModuleAnalyticsView(APIView):
    permission_classes = [IsAdminOrModerator]

    def get(self, request):
        cache_key = "dealbay:analytics:summary"
        cached = cache.get(cache_key)
        if cached is not None:
            return Response(cached)

        from apps.b2b.models import B2BListing, B2BEnquiry
        from apps.classifieds.models import ClassifiedAd, SavedClassifiedAd
        from apps.education.models import Course, Enrollment
        from apps.jobs.models import Job, JobApplication
        from apps.matrimony.models import MatrimonyInterest, MatrimonyProfile
        from apps.payments.models import Payment
        from apps.services.models import Service, ServiceBooking
        from apps.shopping.models import Order, Product

        data = {
            "modules": [
                {
                    "module": "shopping",
                    "label": "Shopping Marketplace",
                    "published_listings": Product.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": Order.objects.count(),
                    "activity_label": "Orders",
                },
                {
                    "module": "classifieds",
                    "label": "Classifieds Marketplace",
                    "published_listings": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.ACTIVE).count(),
                    "activity_count": SavedClassifiedAd.objects.count(),
                    "activity_label": "Saved Ads",
                },
                {
                    "module": "b2b",
                    "label": "B2B Marketplace",
                    "published_listings": B2BListing.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": B2BEnquiry.objects.count(),
                    "activity_label": "Enquiries",
                },
                {
                    "module": "jobs",
                    "label": "Jobs & Recruitment",
                    "published_listings": Job.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": JobApplication.objects.count(),
                    "activity_label": "Applications",
                },
                {
                    "module": "matrimony",
                    "label": "Matrimony & Matchmaking",
                    "published_listings": MatrimonyProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": MatrimonyInterest.objects.count(),
                    "activity_label": "Interests",
                },
                {
                    "module": "services",
                    "label": "Local Services",
                    "published_listings": Service.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": ServiceBooking.objects.count(),
                    "activity_label": "Bookings",
                },
                {
                    "module": "education",
                    "label": "Digital Skills & Training",
                    "published_listings": Course.objects.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "activity_count": Enrollment.objects.count(),
                    "activity_label": "Enrollments",
                },
            ],
            "payments_by_module": list(
                Payment.objects.filter(status="paid")
                .values("module")
                .annotate(count=Count("id"), revenue=Sum("amount"))
            ),
        }
        cache.set(cache_key, data, timeout=60)
        return Response(data)
