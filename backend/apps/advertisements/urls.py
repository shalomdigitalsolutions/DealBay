from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.advertisements.views import AdvertisementViewSet

router = DefaultRouter()
router.register("", AdvertisementViewSet, basename="advertisement")

urlpatterns = [
    path("", include(router.urls)),
]
