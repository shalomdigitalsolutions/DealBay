from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.matrimony.views import (
    MatrimonyInterestDecisionView,
    MatrimonyInterestListCreateView,
    MatrimonyProfileViewSet,
    ProfileBlockView,
    ProfileReportView,
)

router = DefaultRouter()
router.register("profiles", MatrimonyProfileViewSet, basename="matrimony-profile")

urlpatterns = [
    path("interests/", MatrimonyInterestListCreateView.as_view(), name="matrimony-interests"),
    path("interests/<int:pk>/decision/", MatrimonyInterestDecisionView.as_view(), name="matrimony-interest-decision"),
    path("block/", ProfileBlockView.as_view(), name="matrimony-block"),
    path("reports/", ProfileReportView.as_view(), name="matrimony-reports"),
    path("", include(router.urls)),
]
