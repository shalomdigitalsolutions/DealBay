from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.services.views import (
    ProviderAvailabilityView,
    ServiceBookingActionView,
    ServiceBookingListCreateView,
    ServiceCategoryListView,
    ServiceProviderViewSet,
    ServiceReviewListCreateView,
    ServiceViewSet,
)

router = DefaultRouter()
router.register("providers", ServiceProviderViewSet, basename="service-provider")
router.register("listings", ServiceViewSet, basename="service-listing")

urlpatterns = [
    path("categories/", ServiceCategoryListView.as_view(), name="service-categories"),
    path("availability/", ProviderAvailabilityView.as_view(), name="provider-availability"),
    path("bookings/", ServiceBookingListCreateView.as_view(), name="service-bookings"),
    path("bookings/<int:pk>/action/", ServiceBookingActionView.as_view(), name="service-booking-action"),
    path("listings/<int:service_id>/reviews/", ServiceReviewListCreateView.as_view(), name="service-reviews"),
    path("", include(router.urls)),
]
