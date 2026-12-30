from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

from apps.common.views import HealthCheckView

api_v1_patterns = [
    path("", include("apps.common.urls")),
    path("auth/", include("apps.accounts.auth_urls")),
    path("users/", include("apps.accounts.user_urls")),
    path("shopping/", include("apps.shopping.urls")),
    path("b2b/", include("apps.b2b.urls")),
    path("jobs/", include("apps.jobs.urls")),
    path("matrimony/", include("apps.matrimony.urls")),
    path("services/", include("apps.services.urls")),
    path("education/", include("apps.education.urls")),
    path("classifieds/", include("apps.classifieds.urls")),
    path("messages/", include("apps.messaging.urls")),
    path("notifications/", include("apps.notifications.urls")),
    path("payments/", include("apps.payments.urls")),
    path("advertisements/", include("apps.advertisements.urls")),
    path("management/", include("apps.moderation.urls")),
    path("admin-portal/", include("apps.admin_portal.urls")),
    path("analytics/", include("apps.analytics.urls")),
]

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="root-health-check"),
    path("django-admin/", admin.site.urls),
    path("api/v1/", include(api_v1_patterns)),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="api-schema"), name="api-redoc"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
