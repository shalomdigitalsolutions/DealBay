from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts.views import (
    ChangePasswordView,
    DeactivateAccountView,
    RequestRoleView,
    RoleListView,
    UserAddressViewSet,
    UserDocumentViewSet,
    UserProfileView,
    UserSessionListView,
)

router = DefaultRouter()
router.register("addresses", UserAddressViewSet, basename="user-address")
router.register("documents", UserDocumentViewSet, basename="user-document")

urlpatterns = [
    path("profile/", UserProfileView.as_view(), name="user-profile"),
    path("roles/", RoleListView.as_view(), name="role-list"),
    path("roles/request/", RequestRoleView.as_view(), name="role-request"),
    path("sessions/", UserSessionListView.as_view(), name="user-sessions"),
    path("change-password/", ChangePasswordView.as_view(), name="user-change-password"),
    path("deactivate/", DeactivateAccountView.as_view(), name="user-deactivate"),
    path("", include(router.urls)),
]
