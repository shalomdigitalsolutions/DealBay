from django.urls import path

from apps.admin_portal.views_auth_super import (
    AdminChangePasswordView,
    AdminLoginView,
    AdminLogoutView,
    AdminMeView,
    AdminNotificationsView,
    SuperAdminActivityLogsView,
    SuperAdminAdminDetailView,
    SuperAdminAdminsView,
    SuperAdminAnalyticsView,
    SuperAdminBannersView,
    SuperAdminExportCSVView,
    SuperAdminModulesView,
    SuperAdminModuleUpdateView,
    SuperAdminOverviewView,
    SuperAdminPlansView,
    SuperAdminReportsView,
    SuperAdminResetPasswordView,
    SuperAdminSettingsView,
    SuperAdminUserActionView,
    SuperAdminUsersView,
)
from apps.admin_portal.views_modules import (
    B2BAdminView,
    ClassifiedsAdminView,
    JobsAdminView,
    MatrimonyAdminView,
    ServicesAdminView,
    ShoppingAdminView,
    TrainingAdminView,
)

urlpatterns = [
    # Admin Auth & Session
    path("auth/login/", AdminLoginView.as_view(), name="admin-login"),
    path("auth/logout/", AdminLogoutView.as_view(), name="admin-logout"),
    path("auth/me/", AdminMeView.as_view(), name="admin-me"),
    path("auth/change-password/", AdminChangePasswordView.as_view(), name="admin-change-password"),
    path("notifications/", AdminNotificationsView.as_view(), name="admin-notifications"),

    # Super Admin
    path("super-admin/overview/", SuperAdminOverviewView.as_view(), name="sa-overview"),
    path("super-admin/modules/", SuperAdminModulesView.as_view(), name="sa-modules"),
    path("super-admin/modules/<str:code>/", SuperAdminModuleUpdateView.as_view(), name="sa-module-update"),
    path("super-admin/admins/", SuperAdminAdminsView.as_view(), name="sa-admins"),
    path("super-admin/admins/<int:pk>/", SuperAdminAdminDetailView.as_view(), name="sa-admin-detail"),
    path("super-admin/admins/<int:pk>/reset-password/", SuperAdminResetPasswordView.as_view(), name="sa-admin-reset-pw"),
    path("super-admin/users/", SuperAdminUsersView.as_view(), name="sa-users"),
    path("super-admin/users/<int:pk>/action/", SuperAdminUserActionView.as_view(), name="sa-user-action"),
    path("super-admin/analytics/", SuperAdminAnalyticsView.as_view(), name="sa-analytics"),
    path("super-admin/export/<str:dataset>/", SuperAdminExportCSVView.as_view(), name="sa-export"),
    path("super-admin/settings/", SuperAdminSettingsView.as_view(), name="sa-settings"),
    path("super-admin/banners/", SuperAdminBannersView.as_view(), name="sa-banners"),
    path("super-admin/plans/", SuperAdminPlansView.as_view(), name="sa-plans"),
    path("super-admin/reports/", SuperAdminReportsView.as_view(), name="sa-reports"),
    path("super-admin/activity-logs/", SuperAdminActivityLogsView.as_view(), name="sa-activity-logs"),

    # Individual Module Admin Portals (strictly RBAC-enforced)
    path("modules/shopping/", ShoppingAdminView.as_view(), name="admin-mod-shopping"),
    path("modules/classifieds/", ClassifiedsAdminView.as_view(), name="admin-mod-classifieds"),
    path("modules/b2b/", B2BAdminView.as_view(), name="admin-mod-b2b"),
    path("modules/jobs/", JobsAdminView.as_view(), name="admin-mod-jobs"),
    path("modules/matrimony/", MatrimonyAdminView.as_view(), name="admin-mod-matrimony"),
    path("modules/services/", ServicesAdminView.as_view(), name="admin-mod-services"),
    path("modules/training/", TrainingAdminView.as_view(), name="admin-mod-training"),
]
