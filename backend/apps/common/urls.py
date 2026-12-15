from django.urls import path

from apps.common.views import (
    FileUploadView,
    GlobalSearchView,
    HealthCheckView,
    HomepageAggregateView,
    ReportListCreateView,
    ReportResolveView,
    SupportTicketListCreateView,
    SupportTicketReplyView,
)

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("upload/", FileUploadView.as_view(), name="file-upload"),
    path("search/", GlobalSearchView.as_view(), name="global-search"),
    path("homepage/", HomepageAggregateView.as_view(), name="homepage-aggregate"),
    path("support-tickets/", SupportTicketListCreateView.as_view(), name="support-ticket-list"),
    path("support-tickets/<int:pk>/reply/", SupportTicketReplyView.as_view(), name="support-ticket-reply"),
    path("reports/", ReportListCreateView.as_view(), name="report-list-create"),
    path("reports/<int:pk>/resolve/", ReportResolveView.as_view(), name="report-resolve"),
]
