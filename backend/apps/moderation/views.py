from django.contrib.auth import get_user_model
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserDocument, UserRole
from apps.accounts.serializers import UserSummarySerializer
from apps.common.models import ApprovalStatus, Report, SupportTicket
from apps.common.permissions import IsAdminOrModerator
from apps.moderation.models import ApprovalHistory, AuditLog, ListingSubmission
from apps.moderation.services import apply_approval_decision, record_audit_log
from apps.notifications.services import notify_user

User = get_user_model()


class ApprovalHistorySerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True)

    class Meta:
        model = ApprovalHistory
        fields = ("id", "actor_name", "from_status", "to_status", "note", "created_at")


class ListingSubmissionSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source="user.full_name", read_only=True)
    owner_email = serializers.CharField(source="user.email", read_only=True)
    reviewed_by_name = serializers.CharField(source="reviewed_by.full_name", read_only=True)
    history = ApprovalHistorySerializer(many=True, read_only=True)

    class Meta:
        model = ListingSubmission
        fields = (
            "id",
            "user",
            "owner_name",
            "owner_email",
            "module",
            "target_type",
            "target_id",
            "title_snapshot",
            "status",
            "rejection_reason",
            "changes_requested_notes",
            "submitted_at",
            "reviewed_by_name",
            "reviewed_at",
            "updated_at",
            "history",
        )


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True)

    class Meta:
        model = AuditLog
        fields = ("id", "actor_name", "action", "entity_type", "entity_id", "ip_address", "details", "created_at")


class ManagementOverviewView(APIView):
    permission_classes = [IsAdminOrModerator]

    def get(self, request):
        from apps.b2b.models import B2BListing, BusinessProfile
        from apps.education.models import Course, Enrollment
        from apps.jobs.models import EmployerProfile, Job, JobApplication
        from apps.matrimony.models import MatrimonyProfile
        from apps.payments.models import Payment
        from apps.services.models import Service, ServiceBooking, ServiceProvider
        from apps.shopping.models import Order, Product, SellerProfile

        paid_revenue = Payment.objects.filter(status=Payment.Status.PAID).aggregate(total=Sum("amount"))["total"] or 0

        return Response(
            {
                "users": {
                    "total": User.objects.filter(is_deleted=False).count(),
                    "active": User.objects.filter(is_active=True, is_deleted=False, is_suspended=False).count(),
                    "verified": User.objects.filter(is_verified=True, is_deleted=False).count(),
                    "pending_role_requests": UserRole.objects.filter(status=UserRole.Status.PENDING).count(),
                    "pending_documents": UserDocument.objects.filter(status=UserDocument.Status.PENDING).count(),
                },
                "listings": {
                    "pending_approvals": ListingSubmission.objects.filter(
                        status__in=[ApprovalStatus.PENDING_REVIEW, ApprovalStatus.UNDER_REVIEW]
                    ).count(),
                    "total_products": Product.objects.count(),
                    "pending_products": Product.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
                    "total_sellers": SellerProfile.objects.count(),
                    "total_businesses": BusinessProfile.objects.count(),
                    "total_b2b_listings": B2BListing.objects.count(),
                    "total_employers": EmployerProfile.objects.count(),
                    "total_jobs": Job.objects.count(),
                    "total_matrimony_profiles": MatrimonyProfile.objects.count(),
                    "total_service_providers": ServiceProvider.objects.count(),
                    "total_services": Service.objects.count(),
                    "total_courses": Course.objects.count(),
                    "pending_courses": Course.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
                },
                "transactions": {
                    "total_orders": Order.objects.count(),
                    "total_bookings": ServiceBooking.objects.count(),
                    "total_applications": JobApplication.objects.count(),
                    "total_enrollments": Enrollment.objects.count(),
                    "total_payments": Payment.objects.count(),
                    "paid_revenue_inr": str(paid_revenue),
                },
                "moderation": {
                    "open_reports": Report.objects.filter(status=Report.Status.OPEN).count(),
                    "open_tickets": SupportTicket.objects.filter(status=SupportTicket.Status.OPEN).count(),
                },
            }
        )


class MySubmissionsView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ListingSubmissionSerializer

    def get_queryset(self):
        qs = ListingSubmission.objects.filter(user=self.request.user)
        module = self.request.query_params.get("module")
        if module:
            qs = qs.filter(module=module)
        return qs


class ApprovalQueueView(generics.ListAPIView):
    permission_classes = [IsAdminOrModerator]
    serializer_class = ListingSubmissionSerializer

    def get_queryset(self):
        qs = ListingSubmission.objects.select_related("user", "reviewed_by").prefetch_related("history__actor")
        module = self.request.query_params.get("module")
        status_filter = self.request.query_params.get("status")
        target_type = self.request.query_params.get("target_type")
        search = self.request.query_params.get("search")
        if module:
            qs = qs.filter(module=module)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if target_type:
            qs = qs.filter(target_type=target_type)
        if search:
            qs = qs.filter(Q(title_snapshot__icontains=search) | Q(user__full_name__icontains=search))
        return qs


class ApprovalDecisionView(APIView):
    permission_classes = [IsAdminOrModerator]
    decision = "approve"

    def post(self, request, pk):
        submission = get_object_or_404(ListingSubmission, pk=pk)
        note = request.data.get("reason") or request.data.get("note") or ""
        updated = apply_approval_decision(submission, request.user, self.decision, note=note, request=request)
        return Response(ListingSubmissionSerializer(updated).data)


class ManagementUserListView(generics.ListAPIView):
    permission_classes = [IsAdminOrModerator]
    serializer_class = UserSummarySerializer

    def get_queryset(self):
        qs = User.objects.filter(is_deleted=False).prefetch_related("user_roles__role", "profile")
        q = self.request.query_params.get("search")
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(email__icontains=q) | Q(mobile__icontains=q))
        return qs


class ManagementUserActionView(APIView):
    permission_classes = [IsAdminOrModerator]

    def post(self, request, pk):
        target_user = get_object_or_404(User, pk=pk)
        action_name = request.data.get("action")
        reason = request.data.get("reason", "")

        if target_user.id == request.user.id and action_name in ("suspend", "deactivate"):
            raise ValidationError("You cannot suspend your own administrator account.")

        if action_name == "suspend":
            target_user.is_suspended = True
            target_user.suspension_reason = reason or "Suspended by administrator"
            target_user.save(update_fields=["is_suspended", "suspension_reason", "updated_at"])
        elif action_name == "restore":
            target_user.is_suspended = False
            target_user.is_active = True
            target_user.suspension_reason = ""
            target_user.save(update_fields=["is_suspended", "is_active", "suspension_reason", "updated_at"])
        elif action_name == "verify":
            target_user.is_verified = True
            target_user.email_verified = True
            target_user.save(update_fields=["is_verified", "email_verified", "updated_at"])
        elif action_name == "grant_role":
            role_code = request.data.get("role_code")
            role = get_object_or_404(Role, code=role_code)
            UserRole.objects.update_or_create(
                user=target_user,
                role=role,
                defaults={
                    "status": UserRole.Status.APPROVED,
                    "approved_by": request.user,
                    "approved_at": timezone.now(),
                },
            )
        else:
            raise ValidationError("Unsupported user action.")

        record_audit_log(
            actor=request.user,
            action=f"user_{action_name}",
            entity_type="user",
            entity_id=target_user.id,
            details={"reason": reason},
            request=request,
        )
        return Response(UserSummarySerializer(target_user).data)


class PendingRoleRequestsView(APIView):
    permission_classes = [IsAdminOrModerator]

    def get(self, request):
        qs = UserRole.objects.select_related("user", "role").order_by("-created_at")
        status_filter = request.query_params.get("status", "pending")
        if status_filter != "all":
            qs = qs.filter(status=status_filter)
        data = [
            {
                "id": ur.id,
                "user_id": ur.user_id,
                "user_name": ur.user.full_name,
                "user_email": ur.user.email,
                "role_code": ur.role.code,
                "role_name": ur.role.name,
                "status": ur.status,
                "notes": ur.notes,
                "created_at": ur.created_at,
            }
            for ur in qs[:100]
        ]
        return Response({"results": data})


class RoleRequestDecisionView(APIView):
    permission_classes = [IsAdminOrModerator]

    def post(self, request, pk):
        user_role = get_object_or_404(UserRole, pk=pk)
        decision = request.data.get("decision")
        if decision not in ("approve", "reject"):
            raise ValidationError("decision must be 'approve' or 'reject'.")
        user_role.status = UserRole.Status.APPROVED if decision == "approve" else UserRole.Status.REJECTED
        user_role.approved_by = request.user
        user_role.approved_at = timezone.now()
        user_role.notes = request.data.get("note", user_role.notes)
        user_role.save()
        notify_user(
            user_role.user,
            category="account",
            title=f"Role Request {user_role.status.title()}",
            message=f"Your request for the {user_role.role.name} role has been {user_role.status}.",
            link="/dashboard/profile",
        )
        record_audit_log(
            actor=request.user,
            action=f"role_{decision}",
            entity_type="user_role",
            entity_id=user_role.id,
            details={"role": user_role.role.code, "user_id": user_role.user_id},
            request=request,
        )
        return Response({"id": user_role.id, "status": user_role.status})


class AuditLogListView(generics.ListAPIView):
    permission_classes = [IsAdminOrModerator]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("actor").all()
