from django.urls import path

from apps.analytics.views import ModuleAnalyticsView

urlpatterns = [
    path("summary/", ModuleAnalyticsView.as_view(), name="analytics-summary"),
]
