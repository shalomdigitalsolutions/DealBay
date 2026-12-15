from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.jobs.views import (
    EmployerProfileViewSet,
    JobApplicationListCreateView,
    JobApplicationStatusView,
    JobCategoryListView,
    JobSeekerProfileView,
    JobViewSet,
    ResumeListCreateView,
    SavedJobDeleteView,
    SavedJobView,
)

router = DefaultRouter()
router.register("employers", EmployerProfileViewSet, basename="job-employer")
router.register("listings", JobViewSet, basename="job-listing")

urlpatterns = [
    path("categories/", JobCategoryListView.as_view(), name="job-categories"),
    path("seeker-profile/", JobSeekerProfileView.as_view(), name="job-seeker-profile"),
    path("resumes/", ResumeListCreateView.as_view(), name="job-resumes"),
    path("applications/", JobApplicationListCreateView.as_view(), name="job-applications"),
    path("applications/<int:pk>/status/", JobApplicationStatusView.as_view(), name="job-application-status"),
    path("saved/", SavedJobView.as_view(), name="job-saved"),
    path("saved/<int:job_id>/", SavedJobDeleteView.as_view(), name="job-saved-delete"),
    path("", include(router.urls)),
]
