from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.education.views import (
    CompleteLessonView,
    CourseCategoryListView,
    CourseLessonCreateView,
    CourseModuleCreateView,
    CourseReviewListCreateView,
    CourseViewSet,
    EnrollmentListCreateView,
    InstructorProfileViewSet,
)

router = DefaultRouter()
router.register("instructors", InstructorProfileViewSet, basename="education-instructor")
router.register("courses", CourseViewSet, basename="education-course")

urlpatterns = [
    path("categories/", CourseCategoryListView.as_view(), name="education-categories"),
    path("courses/<int:course_id>/modules/", CourseModuleCreateView.as_view(), name="education-module-create"),
    path("modules/<int:module_id>/lessons/", CourseLessonCreateView.as_view(), name="education-lesson-create"),
    path("enrollments/", EnrollmentListCreateView.as_view(), name="education-enrollments"),
    path("lessons/<int:lesson_id>/complete/", CompleteLessonView.as_view(), name="education-lesson-complete"),
    path("courses/<int:course_id>/reviews/", CourseReviewListCreateView.as_view(), name="education-reviews"),
    path("", include(router.urls)),
]
