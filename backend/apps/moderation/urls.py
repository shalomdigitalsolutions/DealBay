from django.urls import path

from apps.moderation.views import (
    ApprovalDecisionView,
    ApprovalQueueView,
    AuditLogListView,
    ManagementOverviewView,
    ManagementUserActionView,
    ManagementUserListView,
    MySubmissionsView,
    PendingRoleRequestsView,
    RoleRequestDecisionView,
)

urlpatterns = [
    path("overview/", ManagementOverviewView.as_view(), name="management-overview"),
    path("my-submissions/", MySubmissionsView.as_view(), name="my-submissions"),
    path("approvals/", ApprovalQueueView.as_view(), name="approval-queue"),
    path("approvals/<int:pk>/approve/", ApprovalDecisionView.as_view(decision="approve"), name="approval-approve"),
    path("approvals/<int:pk>/reject/", ApprovalDecisionView.as_view(decision="reject"), name="approval-reject"),
    path(
        "approvals/<int:pk>/request-changes/",
        ApprovalDecisionView.as_view(decision="request_changes"),
        name="approval-request-changes",
    ),
    path("users/", ManagementUserListView.as_view(), name="management-users"),
    path("users/<int:pk>/action/", ManagementUserActionView.as_view(), name="management-user-action"),
    path("role-requests/", PendingRoleRequestsView.as_view(), name="management-role-requests"),
    path("role-requests/<int:pk>/decision/", RoleRequestDecisionView.as_view(), name="management-role-decision"),
    path("audit-logs/", AuditLogListView.as_view(), name="management-audit-logs"),
]
