import csv
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Role, UserProfile, UserRole
from apps.admin_portal.models import (
    AdminActivityLog,
    AdminModuleAssignment,
    AdminPermission,
    AdminProfile,
    PlatformModule,
    PlatformSetting,
    SubscriptionPlan,
)
from apps.admin_portal.permissions import (
    MODULE_ROLE_MAP,
    IsAnyAdmin,
    IsSuperAdmin,
    get_active_admin_profile,
    is_super_admin,
)
from apps.admin_portal.services import log_admin_activity, notify_admins, serialize_admin_session
from apps.advertisements.models import Advertisement
from apps.b2b.models import B2BListing, BusinessProfile
from apps.classifieds.models import ClassifiedAd
from apps.common.models import ApprovalStatus, Report, SupportTicket
from apps.education.models import Course, Enrollment, InstructorProfile
from apps.jobs.models import EmployerProfile, Job, JobApplication
from apps.matrimony.models import MatrimonyProfile
from apps.notifications.models import Notification
from apps.payments.models import Payment
from apps.services.models import Service, ServiceBooking, ServiceProvider
from apps.shopping.models import Order, Product, SellerProfile

User = get_user_model()


def _paginate(qs, request, default_size=15):
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except ValueError:
        page = 1
    try:
        page_size = min(100, max(1, int(request.query_params.get("page_size", default_size))))
    except ValueError:
        page_size = default_size
    total = qs.count() if hasattr(qs, "count") else len(qs)
    start = (page - 1) * page_size
    end = start + page_size
    return qs[start:end], {"page": page, "page_size": page_size, "total": total, "total_pages": max(1, (total + page_size - 1) // page_size)}


def _module_live_stats(code: str) -> dict:
    if code == "shopping":
        return {
            "total_listings": Product.objects.count(),
            "pending_approvals": Product.objects.filter(status__in=[ApprovalStatus.PENDING_REVIEW, ApprovalStatus.UNDER_REVIEW]).count(),
            "total_users": SellerProfile.objects.count(),
            "revenue": float(Payment.objects.filter(module="shopping", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "classifieds":
        return {
            "total_listings": ClassifiedAd.objects.count(),
            "pending_approvals": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.PENDING_REVIEW).count(),
            "total_users": ClassifiedAd.objects.values("seller_phone").distinct().count(),
            "revenue": float(Payment.objects.filter(module="classifieds", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "b2b":
        return {
            "total_listings": B2BListing.objects.count() + BusinessProfile.objects.count(),
            "pending_approvals": BusinessProfile.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count()
            + B2BListing.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_users": BusinessProfile.objects.count(),
            "revenue": float(Payment.objects.filter(module="b2b", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "jobs":
        return {
            "total_listings": Job.objects.count(),
            "pending_approvals": Job.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_users": EmployerProfile.objects.count() + JobApplication.objects.values("applicant").distinct().count(),
            "revenue": float(Payment.objects.filter(module="jobs", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "matrimony":
        return {
            "total_listings": MatrimonyProfile.objects.count(),
            "pending_approvals": MatrimonyProfile.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_users": MatrimonyProfile.objects.count(),
            "revenue": float(Payment.objects.filter(module="matrimony", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "services":
        return {
            "total_listings": Service.objects.count(),
            "pending_approvals": Service.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count()
            + ServiceProvider.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_users": ServiceProvider.objects.count(),
            "revenue": float(Payment.objects.filter(module="services", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    if code == "training":
        return {
            "total_listings": Course.objects.count(),
            "pending_approvals": Course.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_users": InstructorProfile.objects.count() + Enrollment.objects.values("student").distinct().count(),
            "revenue": float(Payment.objects.filter(module="education", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
        }
    return {"total_listings": 0, "pending_approvals": 0, "total_users": 0, "revenue": 0}


# ---------------- ADMIN AUTH ----------------
class AdminLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        identifier = (request.data.get("email") or request.data.get("identifier") or "").strip().lower()
        password = request.data.get("password") or ""
        if not identifier or not password:
            return Response({"detail": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

        user_obj = User.objects.filter(Q(email__iexact=identifier) | Q(mobile=identifier)).first()
        if not user_obj or not user_obj.check_password(password):
            return Response({"detail": "Invalid administrator credentials."}, status=status.HTTP_401_UNAUTHORIZED)

        if user_obj.is_suspended or not user_obj.is_active:
            return Response({"detail": "This administrator account is inactive or suspended."}, status=status.HTTP_403_FORBIDDEN)

        user = user_obj

        profile = get_active_admin_profile(user)
        if not profile:
            return Response(
                {"detail": "Access denied. This account does not have administrator privileges."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not is_super_admin(user) and not AdminModuleAssignment.objects.filter(admin_profile=profile, is_active=True).exists():
            return Response(
                {"detail": "No active module is assigned to this administrator. Contact Super Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )

        profile.last_login_at = timezone.now()
        profile.save(update_fields=["last_login_at", "updated_at"])

        refresh = RefreshToken.for_user(user)
        session = serialize_admin_session(user)
        log_admin_activity(
            actor=user,
            module_code="global" if session["is_super_admin"] else (session["assigned_modules"][0] if session["assigned_modules"] else "global"),
            action="admin_login",
            target_type="admin",
            target_id=profile.id,
            description=f"{user.full_name} signed into DealBay Admin Portal ({session['role_label']})",
            request=request,
        )
        return Response(
            {
                "tokens": {"access": str(refresh.access_token), "refresh": str(refresh)},
                "admin": session,
            }
        )


class AdminLogoutView(APIView):
    permission_classes = [IsAnyAdmin]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        session = serialize_admin_session(request.user)
        log_admin_activity(
            actor=request.user,
            module_code="global" if session["is_super_admin"] else (session["assigned_modules"][0] if session["assigned_modules"] else "global"),
            action="admin_logout",
            target_type="admin",
            target_id=session["admin_profile_id"],
            description=f"{request.user.full_name} logged out of Admin Portal",
            request=request,
        )
        return Response({"detail": "Logged out successfully."})


class AdminMeView(APIView):
    permission_classes = [IsAnyAdmin]

    def get(self, request):
        return Response(serialize_admin_session(request.user))


class AdminChangePasswordView(APIView):
    permission_classes = [IsAnyAdmin]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        current = request.data.get("current_password") or ""
        new_pw = request.data.get("new_password") or ""
        if len(new_pw) < 8:
            raise ValidationError("New password must be at least 8 characters.")
        if not request.user.check_password(current):
            raise ValidationError("Current password is incorrect.")
        request.user.set_password(new_pw)
        request.user.save(update_fields=["password", "updated_at"])
        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="admin_password_changed",
            target_type="admin",
            target_id=request.user.id,
            description=f"{request.user.full_name} updated their password",
            request=request,
        )
        return Response({"detail": "Password updated successfully."})


# ---------------- ADMIN NOTIFICATIONS (ANY ADMIN) ----------------
class AdminNotificationsView(APIView):
    permission_classes = [IsAnyAdmin]

    def get(self, request):
        qs = Notification.objects.filter(user=request.user).order_by("-created_at")
        unread = qs.filter(is_read=False).count()
        items = [
            {
                "id": n.id,
                "category": n.category,
                "title": n.title,
                "message": n.message,
                "link": n.link,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in qs[:30]
        ]
        return Response({"results": items, "unread_count": unread})

    def post(self, request):
        action = request.data.get("action")
        if action == "mark_all_read":
            Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
            return Response({"detail": "All notifications marked as read."})
        if action == "broadcast" and is_super_admin(request.user):
            title = (request.data.get("title") or "").strip()
            message = (request.data.get("message") or "").strip()
            module_code = request.data.get("module_code") or None
            if not title or not message:
                raise ValidationError("Title and message are required.")
            notify_admins(title=title, message=message, category="announcement", module_code=module_code)
            log_admin_activity(
                actor=request.user,
                module_code=module_code or "global",
                action="notification_broadcast",
                target_type="notification",
                description=f"Broadcast notification: {title}",
                request=request,
            )
            return Response({"detail": "Notification broadcast sent."})
        raise ValidationError("Invalid notification action.")


# ---------------- SUPER ADMIN OVERVIEW ----------------
class SuperAdminOverviewView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        paid_revenue = Payment.objects.filter(status=Payment.Status.PAID).aggregate(total=Sum("amount"))["total"] or 0
        modules_data = []
        total_pending = 0
        for mod in PlatformModule.objects.all().order_by("sort_order"):
            st = _module_live_stats(mod.code)
            total_pending += st["pending_approvals"]
            assigned = list(
                AdminModuleAssignment.objects.filter(module=mod, is_active=True)
                .select_related("admin_profile__user")
                .values_list("admin_profile__user__full_name", flat=True)
            )
            modules_data.append(
                {
                    "id": mod.id,
                    "code": mod.code,
                    "name": mod.name,
                    "description": mod.description,
                    "admin_route": mod.admin_route,
                    "is_active": mod.is_active,
                    "commission_rate": str(mod.commission_rate),
                    "assigned_admins": assigned,
                    **st,
                }
            )

        recent_logs = [
            {
                "id": log.id,
                "actor_name": log.admin_user.full_name if log.admin_user else "System",
                "module_code": log.module_code,
                "action": log.action,
                "description": log.description,
                "created_at": log.created_at.isoformat(),
            }
            for log in AdminActivityLog.objects.select_related("admin_user").all()[:10]
        ]

        now = timezone.now()
        user_growth = []
        for i in range(5, -1, -1):
            start = (now - timedelta(days=30 * i)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            end = start + timedelta(days=30)
            cnt = User.objects.filter(created_at__lt=end, is_deleted=False).count()
            user_growth.append({"label": start.strftime("%b"), "count": cnt})

        return Response(
            {
                "kpis": {
                    "total_users": User.objects.filter(is_deleted=False).count(),
                    "active_users": User.objects.filter(is_active=True, is_suspended=False, is_deleted=False).count(),
                    "total_module_admins": AdminProfile.objects.filter(is_super_admin=False, is_active=True).count(),
                    "total_products": Product.objects.count(),
                    "total_classifieds": ClassifiedAd.objects.count(),
                    "total_b2b_businesses": BusinessProfile.objects.count(),
                    "total_job_postings": Job.objects.count(),
                    "total_matrimony_profiles": MatrimonyProfile.objects.count(),
                    "total_service_providers": ServiceProvider.objects.count(),
                    "total_courses": Course.objects.count(),
                    "total_revenue": str(paid_revenue),
                    "pending_approvals": total_pending,
                    "open_reports": Report.objects.filter(status=Report.Status.OPEN).count(),
                    "open_tickets": SupportTicket.objects.filter(status=SupportTicket.Status.OPEN).count(),
                },
                "modules": modules_data,
                "recent_activity": recent_logs,
                "user_growth": user_growth,
            }
        )


# ---------------- SUPER ADMIN MODULE MANAGEMENT ----------------
class SuperAdminModulesView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        data = []
        for mod in PlatformModule.objects.all().order_by("sort_order"):
            st = _module_live_stats(mod.code)
            assigned = [
                {
                    "admin_profile_id": a.admin_profile_id,
                    "name": a.admin_profile.user.full_name,
                    "email": a.admin_profile.user.email,
                }
                for a in AdminModuleAssignment.objects.filter(module=mod, is_active=True).select_related("admin_profile__user")
            ]
            data.append(
                {
                    "id": mod.id,
                    "code": mod.code,
                    "name": mod.name,
                    "description": mod.description,
                    "admin_route": mod.admin_route,
                    "role_code": mod.role_code,
                    "is_active": mod.is_active,
                    "commission_rate": str(mod.commission_rate),
                    "assigned_admins": assigned,
                    **st,
                }
            )
        return Response({"results": data})


class SuperAdminModuleUpdateView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, code):
        mod = get_object_or_404(PlatformModule, code=code)
        if "is_active" in request.data:
            mod.is_active = bool(request.data["is_active"])
        if "commission_rate" in request.data:
            try:
                rate = float(request.data["commission_rate"])
            except (TypeError, ValueError):
                raise ValidationError("commission_rate must be a valid number.")
            if rate < 0 or rate > 100:
                raise ValidationError("commission_rate must be between 0 and 100.")
            mod.commission_rate = rate
        if "description" in request.data:
            mod.description = str(request.data["description"])
        mod.save()
        log_admin_activity(
            actor=request.user,
            module_code=mod.code,
            action="module_updated",
            target_type="module",
            target_id=mod.id,
            description=f"Updated {mod.name} (active={mod.is_active}, commission={mod.commission_rate}%)",
            request=request,
        )
        return Response({"code": mod.code, "is_active": mod.is_active, "commission_rate": str(mod.commission_rate)})


# ---------------- SUPER ADMIN: ADMIN ACCOUNTS CRUD ----------------
class SuperAdminAdminsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        search = (request.query_params.get("search") or "").strip()
        qs = AdminProfile.objects.select_related("user").prefetch_related("assignments__module", "assignments__permissions")
        if search:
            qs = qs.filter(Q(user__full_name__icontains=search) | Q(user__email__icontains=search) | Q(admin_code__icontains=search))
        results = []
        for ap in qs:
            assigns = [
                {
                    "id": a.id,
                    "module_code": a.module.code,
                    "module_name": a.module.name,
                    "is_active": a.is_active,
                    "permissions": list(a.permissions.values_list("code", flat=True)),
                }
                for a in ap.assignments.all()
            ]
            recent_count = AdminActivityLog.objects.filter(admin_user=ap.user).count()
            results.append(
                {
                    "id": ap.id,
                    "user_id": ap.user_id,
                    "admin_code": ap.admin_code,
                    "full_name": ap.user.full_name,
                    "email": ap.user.email,
                    "mobile": ap.user.mobile,
                    "title": ap.title,
                    "department": ap.department,
                    "is_super_admin": ap.is_super_admin,
                    "is_active": ap.is_active and ap.user.is_active,
                    "last_login_at": ap.last_login_at.isoformat() if ap.last_login_at else None,
                    "assignments": assigns,
                    "activity_count": recent_count,
                    "created_at": ap.created_at.isoformat(),
                }
            )
        perms = list(AdminPermission.objects.values("id", "code", "name", "description"))
        modules = list(PlatformModule.objects.values("id", "code", "name"))
        return Response({"results": results, "permissions": perms, "modules": modules})

    @transaction.atomic
    def post(self, request):
        full_name = (request.data.get("full_name") or "").strip()
        email = (request.data.get("email") or "").strip().lower()
        mobile = "".join(ch for ch in str(request.data.get("mobile") or "") if ch.isdigit())[-10:]
        password = request.data.get("password") or ""
        title = (request.data.get("title") or "Module Administrator").strip()
        department = (request.data.get("department") or "").strip()
        module_code = (request.data.get("module_code") or "").strip()
        perm_codes = request.data.get("permissions") or ["view", "create", "edit", "approve", "reject", "delete"]

        if not full_name or not email or len(mobile) != 10 or len(password) < 8:
            raise ValidationError("Full name, valid email, 10-digit mobile, and password (min 8 chars) are required.")
        if User.objects.filter(email__iexact=email).exists():
            raise ValidationError("An account with this email already exists.")
        if User.objects.filter(mobile=mobile).exists():
            raise ValidationError("An account with this mobile already exists.")
        mod = get_object_or_404(PlatformModule, code=module_code)

        user = User.objects.create_user(
            email=email,
            mobile=mobile,
            full_name=full_name,
            password=password,
            is_staff=True,
            email_verified=True,
            mobile_verified=True,
            is_verified=True,
        )
        UserProfile.objects.get_or_create(user=user)
        role_code = MODULE_ROLE_MAP[mod.code]
        role, _ = Role.objects.get_or_create(code=role_code, defaults={"name": f"{mod.name} Admin"})
        UserRole.objects.update_or_create(
            user=user,
            role=role,
            defaults={"status": UserRole.Status.APPROVED, "approved_by": request.user, "approved_at": timezone.now()},
        )
        code = f"AD-{mod.code[:3].upper()}-{user.id:04d}"
        admin_profile = AdminProfile.objects.create(
            user=user,
            admin_code=code,
            title=title,
            department=department or mod.name,
            is_super_admin=False,
            is_active=True,
            created_by=request.user,
        )
        assignment = AdminModuleAssignment.objects.create(
            admin_profile=admin_profile,
            module=mod,
            is_active=True,
            assigned_by=request.user,
        )
        perms = AdminPermission.objects.filter(code__in=perm_codes)
        assignment.permissions.set(perms)

        notify_admins(
            title=f"New Module Admin Created: {full_name}",
            message=f"Assigned to {mod.name} ({code}).",
            category="admin",
            link="/super-admin/admins",
            module_code=mod.code,
        )
        log_admin_activity(
            actor=request.user,
            module_code=mod.code,
            action="admin_created",
            target_type="admin",
            target_id=admin_profile.id,
            description=f"Created module admin {full_name} ({email}) for {mod.name}",
            metadata={"permissions": perm_codes},
            request=request,
        )
        return Response({"id": admin_profile.id, "admin_code": code, "email": email}, status=status.HTTP_201_CREATED)


class SuperAdminAdminDetailView(APIView):
    permission_classes = [IsSuperAdmin]

    @transaction.atomic
    def patch(self, request, pk):
        ap = get_object_or_404(AdminProfile.objects.select_related("user"), pk=pk)
        if ap.is_super_admin and request.data.get("is_active") is False:
            raise ValidationError("Cannot deactivate the Super Admin account.")
        if "full_name" in request.data:
            ap.user.full_name = str(request.data["full_name"]).strip()
            ap.user.save(update_fields=["full_name", "updated_at"])
        if "title" in request.data:
            ap.title = str(request.data["title"]).strip()
        if "department" in request.data:
            ap.department = str(request.data["department"]).strip()
        if "is_active" in request.data:
            active_flag = bool(request.data["is_active"])
            ap.is_active = active_flag
            ap.user.is_active = active_flag
            ap.user.save(update_fields=["is_active", "updated_at"])
        ap.save()

        if "module_code" in request.data and not ap.is_super_admin:
            mod = get_object_or_404(PlatformModule, code=request.data["module_code"])
            # Revoke previous module assignments so module admins stay strictly single-module
            AdminModuleAssignment.objects.filter(admin_profile=ap).exclude(module=mod).delete()
            UserRole.objects.filter(user=ap.user, role__code__in=MODULE_ROLE_MAP.values()).exclude(
                role__code=MODULE_ROLE_MAP[mod.code]
            ).update(status=UserRole.Status.REVOKED)
            role, _ = Role.objects.get_or_create(code=MODULE_ROLE_MAP[mod.code], defaults={"name": f"{mod.name} Admin"})
            UserRole.objects.update_or_create(
                user=ap.user,
                role=role,
                defaults={"status": UserRole.Status.APPROVED, "approved_by": request.user, "approved_at": timezone.now()},
            )
            assign, _ = AdminModuleAssignment.objects.update_or_create(
                admin_profile=ap,
                module=mod,
                defaults={"is_active": True, "assigned_by": request.user},
            )
            if "permissions" in request.data:
                assign.permissions.set(AdminPermission.objects.filter(code__in=request.data["permissions"]))
        elif "permissions" in request.data:
            assign = ap.assignments.filter(is_active=True).first()
            if assign:
                assign.permissions.set(AdminPermission.objects.filter(code__in=request.data["permissions"]))

        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="admin_updated",
            target_type="admin",
            target_id=ap.id,
            description=f"Updated admin {ap.user.full_name} (active={ap.is_active})",
            metadata={k: v for k, v in request.data.items() if k != "password"},
            request=request,
        )
        return Response({"id": ap.id, "is_active": ap.is_active, "detail": "Admin updated."})

    def delete(self, request, pk):
        ap = get_object_or_404(AdminProfile.objects.select_related("user"), pk=pk)
        if ap.is_super_admin:
            raise ValidationError("Cannot remove Super Admin access.")
        user = ap.user
        name = user.full_name
        UserRole.objects.filter(user=user, role__code__in=MODULE_ROLE_MAP.values()).update(status=UserRole.Status.REVOKED)
        user.is_staff = False
        user.save(update_fields=["is_staff", "updated_at"])
        ap.delete()
        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="admin_removed",
            target_type="admin",
            target_id=pk,
            description=f"Removed admin access for {name}",
            request=request,
        )
        return Response({"detail": f"Admin access removed for {name}."})


class SuperAdminResetPasswordView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, pk):
        ap = get_object_or_404(AdminProfile.objects.select_related("user"), pk=pk)
        new_pw = request.data.get("new_password") or ""
        if len(new_pw) < 8:
            raise ValidationError("Password must be at least 8 characters.")
        ap.user.set_password(new_pw)
        ap.user.save(update_fields=["password", "updated_at"])
        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="admin_password_reset",
            target_type="admin",
            target_id=ap.id,
            description=f"Reset password for admin {ap.user.email}",
            request=request,
        )
        return Response({"detail": f"Password reset successfully for {ap.user.email}."})


# ---------------- SUPER ADMIN: GLOBAL USERS ----------------
class SuperAdminUsersView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        search = (request.query_params.get("search") or "").strip()
        status_f = (request.query_params.get("status") or "all").strip()
        qs = User.objects.filter(is_deleted=False).prefetch_related("user_roles__role", "profile").order_by("-created_at")
        if search:
            qs = qs.filter(Q(full_name__icontains=search) | Q(email__icontains=search) | Q(mobile__icontains=search))
        if status_f == "active":
            qs = qs.filter(is_active=True, is_suspended=False)
        elif status_f == "suspended":
            qs = qs.filter(is_suspended=True)
        elif status_f == "verified":
            qs = qs.filter(is_verified=True)
        page_qs, meta = _paginate(qs, request)
        results = [
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "mobile": u.mobile,
                "city": u.profile.city if hasattr(u, "profile") else "",
                "is_verified": u.is_verified,
                "is_suspended": u.is_suspended,
                "is_active": u.is_active,
                "roles": u.approved_role_codes(),
                "created_at": u.created_at.isoformat(),
            }
            for u in page_qs
        ]
        return Response({"results": results, "meta": meta})


class SuperAdminUserActionView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        action = request.data.get("action")
        reason = (request.data.get("reason") or "").strip()
        if target.id == request.user.id and action in ("suspend", "delete"):
            raise ValidationError("You cannot suspend or delete your own Super Admin account.")
        if action == "suspend":
            target.is_suspended = True
            target.suspension_reason = reason or "Suspended by Super Admin"
            target.save(update_fields=["is_suspended", "suspension_reason", "updated_at"])
        elif action == "restore":
            target.is_suspended = False
            target.is_active = True
            target.suspension_reason = ""
            target.save(update_fields=["is_suspended", "is_active", "suspension_reason", "updated_at"])
        elif action == "verify":
            target.is_verified = True
            target.email_verified = True
            target.save(update_fields=["is_verified", "email_verified", "updated_at"])
        elif action == "delete":
            target.is_deleted = True
            target.is_active = False
            target.deleted_at = timezone.now()
            target.save(update_fields=["is_deleted", "is_active", "deleted_at", "updated_at"])
        else:
            raise ValidationError("Invalid user action.")

        log_admin_activity(
            actor=request.user,
            module_code="global",
            action=f"user_{action}",
            target_type="user",
            target_id=target.id,
            description=f"{action.title()} user {target.email}" + (f" — {reason}" if reason else ""),
            request=request,
        )
        return Response({"detail": f"User {action} completed."})


# ---------------- SUPER ADMIN: ANALYTICS & CSV EXPORT ----------------
class SuperAdminAnalyticsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        module_breakdown = []
        for mod in PlatformModule.objects.all().order_by("sort_order"):
            module_breakdown.append({"code": mod.code, "name": mod.name, **_module_live_stats(mod.code)})
        payments_by_module = list(
            Payment.objects.filter(status=Payment.Status.PAID)
            .values("module")
            .annotate(count=Count("id"), revenue=Sum("amount"))
        )
        activity_by_action = list(
            AdminActivityLog.objects.values("action").annotate(count=Count("id")).order_by("-count")[:8]
        )
        return Response(
            {
                "modules": module_breakdown,
                "payments_by_module": payments_by_module,
                "activity_by_action": activity_by_action,
                "totals": {
                    "orders": Order.objects.count(),
                    "bookings": ServiceBooking.objects.count(),
                    "applications": JobApplication.objects.count(),
                    "enrollments": Enrollment.objects.count(),
                    "payments": Payment.objects.count(),
                    "revenue_inr": str(Payment.objects.filter(status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0),
                },
            }
        )


class SuperAdminExportCSVView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request, dataset):
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = f'attachment; filename="dealbay-{dataset}.csv"'
        writer = csv.writer(response)

        if dataset == "users":
            writer.writerow(["ID", "Full Name", "Email", "Mobile", "Verified", "Suspended", "Created At"])
            for u in User.objects.filter(is_deleted=False):
                writer.writerow([u.id, u.full_name, u.email, u.mobile, u.is_verified, u.is_suspended, u.created_at.isoformat()])
        elif dataset == "products":
            writer.writerow(["ID", "Title", "Seller", "Price", "Stock", "City", "Status"])
            for p in Product.objects.select_related("seller"):
                writer.writerow([p.id, p.title, p.seller.store_name, p.price, p.stock_quantity, p.city, p.status])
        elif dataset == "classifieds":
            writer.writerow(["ID", "Title", "Category", "Price", "Condition", "Location", "Seller", "Status"])
            for a in ClassifiedAd.objects.select_related("category"):
                writer.writerow([a.id, a.title, a.category.name, a.price, a.condition, a.location, a.seller_name, a.status])
        elif dataset == "jobs":
            writer.writerow(["ID", "Title", "Company", "City", "Min CTC", "Max CTC", "Status"])
            for j in Job.objects.select_related("employer"):
                writer.writerow([j.id, j.title, j.employer.company_name, j.city, j.salary_min_inr, j.salary_max_inr, j.status])
        elif dataset == "activity-logs":
            writer.writerow(["ID", "Admin", "Module", "Action", "Description", "IP", "Created At"])
            for l in AdminActivityLog.objects.select_related("admin_user"):
                writer.writerow([l.id, l.admin_user.email if l.admin_user else "system", l.module_code, l.action, l.description, l.ip_address, l.created_at.isoformat()])
        elif dataset == "payments":
            writer.writerow(["ID", "Reference", "Module", "Amount", "Status", "Gateway", "Created At"])
            for p in Payment.objects.all():
                writer.writerow([p.id, p.order_reference, p.module, p.amount, p.status, p.gateway, p.created_at.isoformat()])
        elif dataset == "businesses":
            writer.writerow(["ID", "Company", "Type", "Industry", "City", "GST", "Verified", "Status"])
            for b in BusinessProfile.objects.all():
                writer.writerow([b.id, b.company_name, b.business_type, b.industry, b.city, b.gst_number, b.is_verified, b.status])
        elif dataset == "matrimony":
            writer.writerow(["ID", "Profile Code", "Display Name", "Gender", "Age", "City", "Verified", "Status"])
            for mp in MatrimonyProfile.objects.all():
                writer.writerow([mp.id, mp.profile_code, mp.display_name, mp.gender, mp.age, mp.city, mp.is_verified, mp.status])
        elif dataset == "services":
            writer.writerow(["ID", "Title", "Provider", "Price", "City", "Rating", "Status"])
            for s in Service.objects.select_related("provider"):
                writer.writerow([s.id, s.title, s.provider.business_name, s.base_price, s.city, s.rating_avg, s.status])
        elif dataset == "courses":
            writer.writerow(["ID", "Title", "Instructor", "Price", "Level", "Enrollments", "Status"])
            for c in Course.objects.select_related("instructor"):
                writer.writerow([c.id, c.title, c.instructor.display_name, c.price, c.level, c.enrollments.count(), c.status])
        else:
            return Response({"detail": "Unknown export dataset."}, status=status.HTTP_400_BAD_REQUEST)

        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="report_exported",
            target_type="csv",
            description=f"Exported CSV report: {dataset}",
            request=request,
        )
        return response


# ---------------- SUPER ADMIN: SETTINGS, BANNERS, PLANS, REPORTS, LOGS ----------------
class SuperAdminSettingsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        settings_list = list(PlatformSetting.objects.values("id", "key", "category", "value", "description", "updated_at"))
        return Response({"results": settings_list})

    def patch(self, request):
        updates = request.data.get("settings") or []
        if not isinstance(updates, list):
            raise ValidationError("settings must be a list of {key, value}.")
        for item in updates:
            key = item.get("key")
            if not key:
                continue
            PlatformSetting.objects.update_or_create(
                key=key,
                defaults={
                    "category": item.get("category", "general"),
                    "value": item.get("value", {}),
                    "description": item.get("description", ""),
                    "updated_by": request.user,
                },
            )
        log_admin_activity(
            actor=request.user,
            module_code="global",
            action="settings_updated",
            target_type="platform_setting",
            description=f"Updated {len(updates)} platform setting(s)",
            request=request,
        )
        return Response({"detail": "Platform settings saved."})


class SuperAdminBannersView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        items = [
            {
                "id": ad.id,
                "title": ad.title,
                "subtitle": ad.subtitle,
                "badge_text": ad.badge_text,
                "cta_label": ad.cta_label,
                "image_url": ad.image_url,
                "target_url": ad.target_url,
                "placement": ad.placement,
                "module": ad.module,
                "status": ad.status,
                "created_at": ad.created_at.isoformat(),
            }
            for ad in Advertisement.objects.all()
        ]
        return Response({"results": items})

    def post(self, request):
        ad = Advertisement.objects.create(
            title=str(request.data.get("title") or "").strip(),
            subtitle=str(request.data.get("subtitle") or "").strip(),
            badge_text=str(request.data.get("badge_text") or "").strip(),
            cta_label=str(request.data.get("cta_label") or "Explore Now").strip(),
            image_url=str(request.data.get("image_url") or "/images/banners/hero-slide-1.jpg").strip(),
            target_url=str(request.data.get("target_url") or "/").strip(),
            placement=str(request.data.get("placement") or "homepage_banner"),
            module=str(request.data.get("module") or "all"),
            status=ApprovalStatus.PUBLISHED,
            created_by=request.user,
        )
        log_admin_activity(actor=request.user, module_code="global", action="banner_created", target_type="advertisement", target_id=ad.id, description=f"Created banner: {ad.title}", request=request)
        return Response({"id": ad.id, "title": ad.title}, status=status.HTTP_201_CREATED)

    def delete(self, request):
        ad_id = request.query_params.get("id") or request.data.get("id")
        ad = get_object_or_404(Advertisement, pk=ad_id)
        title = ad.title
        ad.delete()
        log_admin_activity(actor=request.user, module_code="global", action="banner_deleted", target_type="advertisement", target_id=ad_id, description=f"Deleted banner: {title}", request=request)
        return Response({"detail": "Banner deleted."})


class SuperAdminPlansView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        plans = list(SubscriptionPlan.objects.values("id", "name", "code", "module", "billing_cycle", "price_inr", "features", "max_listings", "is_active"))
        return Response({"results": plans})

    def post(self, request):
        name = str(request.data.get("name") or "").strip()
        code = str(request.data.get("code") or name.lower().replace(" ", "_")).strip()
        plan = SubscriptionPlan.objects.create(
            name=name,
            code=code,
            module=str(request.data.get("module") or "global"),
            billing_cycle=str(request.data.get("billing_cycle") or "monthly"),
            price_inr=request.data.get("price_inr") or 0,
            max_listings=int(request.data.get("max_listings") or 20),
            features=request.data.get("features") or [],
            is_active=True,
        )
        log_admin_activity(actor=request.user, module_code=plan.module, action="plan_created", target_type="subscription", target_id=plan.id, description=f"Created subscription plan: {plan.name}", request=request)
        return Response({"id": plan.id, "name": plan.name}, status=status.HTTP_201_CREATED)

    def patch(self, request):
        plan = get_object_or_404(SubscriptionPlan, pk=request.data.get("id"))
        if "is_active" in request.data:
            plan.is_active = bool(request.data["is_active"])
        if "price_inr" in request.data:
            plan.price_inr = request.data["price_inr"]
        plan.save()
        log_admin_activity(actor=request.user, module_code=plan.module, action="plan_updated", target_type="subscription", target_id=plan.id, description=f"Updated plan: {plan.name}", request=request)
        return Response({"detail": "Plan updated."})


class SuperAdminReportsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        reports = [
            {
                "id": r.id,
                "kind": "report",
                "module": r.module,
                "reporter": r.reporter.full_name,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "reason": r.reason,
                "details": r.details,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in Report.objects.select_related("reporter").all()[:100]
        ]
        tickets = [
            {
                "id": t.id,
                "kind": "complaint",
                "module": t.module,
                "reporter": t.user.full_name,
                "subject": t.subject,
                "message": t.message,
                "priority": t.priority,
                "status": t.status,
                "admin_reply": t.admin_reply,
                "created_at": t.created_at.isoformat(),
            }
            for t in SupportTicket.objects.select_related("user").all()[:100]
        ]
        return Response({"reports": reports, "complaints": tickets})

    def post(self, request):
        kind = request.data.get("kind")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "Resolved by Super Admin")
        if kind == "report":
            r = get_object_or_404(Report, pk=pk)
            r.status = Report.Status.ACTION_TAKEN
            r.resolution_note = note
            r.resolved_by = request.user
            r.save()
            log_admin_activity(actor=request.user, module_code=r.module, action="report_resolved", target_type="report", target_id=r.id, description=f"Resolved report #{r.id}: {note}", request=request)
            return Response({"detail": "Report marked resolved."})
        if kind == "complaint":
            t = get_object_or_404(SupportTicket, pk=pk)
            t.status = SupportTicket.Status.RESOLVED
            t.admin_reply = note
            t.assigned_to = request.user
            t.save()
            log_admin_activity(actor=request.user, module_code=t.module, action="complaint_resolved", target_type="ticket", target_id=t.id, description=f"Resolved complaint #{t.id}", request=request)
            return Response({"detail": "Complaint resolved."})
        raise ValidationError("Invalid kind.")


class SuperAdminActivityLogsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        module_code = (request.query_params.get("module") or "").strip()
        action = (request.query_params.get("action") or "").strip()
        search = (request.query_params.get("search") or "").strip()
        qs = AdminActivityLog.objects.select_related("admin_user").all()
        if module_code and module_code != "all":
            qs = qs.filter(module_code=module_code)
        if action and action != "all":
            qs = qs.filter(action=action)
        if search:
            qs = qs.filter(Q(description__icontains=search) | Q(admin_user__email__icontains=search) | Q(admin_user__full_name__icontains=search))
        page_qs, meta = _paginate(qs, request, default_size=20)
        results = [
            {
                "id": l.id,
                "actor_name": l.admin_user.full_name if l.admin_user else "System",
                "actor_email": l.admin_user.email if l.admin_user else "",
                "module_code": l.module_code,
                "action": l.action,
                "target_type": l.target_type,
                "target_id": l.target_id,
                "description": l.description,
                "ip_address": l.ip_address or "",
                "created_at": l.created_at.isoformat(),
            }
            for l in page_qs
        ]
        return Response({"results": results, "meta": meta})
