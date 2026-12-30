from apps.admin_portal.models import AdminActivityLog, AdminModuleAssignment
from apps.admin_portal.permissions import get_active_admin_profile, get_assigned_module_codes, is_super_admin
from apps.moderation.services import get_client_ip, record_audit_log
from apps.notifications.models import Notification


def log_admin_activity(
    actor,
    action: str,
    module_code: str = "global",
    target_type: str = "",
    target_id=None,
    description: str = "",
    metadata=None,
    request=None,
):
    entry = AdminActivityLog.objects.create(
        admin_user=actor if getattr(actor, "is_authenticated", False) else None,
        module_code=module_code,
        action=action,
        target_type=target_type,
        target_id=target_id,
        description=description,
        ip_address=get_client_ip(request),
        metadata=metadata or {},
    )
    record_audit_log(
        actor=actor,
        action=action,
        entity_type=target_type or module_code,
        entity_id=target_id,
        details={"module": module_code, "description": description, **(metadata or {})},
        request=request,
    )
    return entry


def serialize_admin_session(user) -> dict:
    profile = get_active_admin_profile(user)
    super_flag = is_super_admin(user)
    module_codes = get_assigned_module_codes(user)
    assignments = []
    if profile:
        qs = (
            AdminModuleAssignment.objects.filter(admin_profile=profile, is_active=True)
            .select_related("module")
            .prefetch_related("permissions")
        )
        for a in qs:
            assignments.append(
                {
                    "id": a.id,
                    "module_code": a.module.code,
                    "module_name": a.module.name,
                    "admin_route": a.module.admin_route,
                    "permissions": list(a.permissions.values_list("code", flat=True)),
                }
            )
    if super_flag:
        default_route = "/super-admin/dashboard"
        role_code = "super_admin"
        role_label = "Super Admin"
    elif assignments:
        default_route = assignments[0]["admin_route"]
        role_code = f"{assignments[0]['module_code']}_admin"
        role_label = f"{assignments[0]['module_name']} Admin"
    else:
        default_route = "/admin/login"
        role_code = "none"
        role_label = "No Module Assigned"

    unread_notifications = Notification.objects.filter(user=user, is_read=False).count()

    return {
        "id": user.id,
        "admin_profile_id": profile.id if profile else None,
        "admin_code": profile.admin_code if profile else "",
        "full_name": user.full_name,
        "email": user.email,
        "mobile": user.mobile,
        "title": profile.title if profile else "Administrator",
        "department": profile.department if profile else "",
        "is_super_admin": super_flag,
        "is_active": bool(profile.is_active) if profile else False,
        "role_code": role_code,
        "role_label": role_label,
        "assigned_modules": module_codes,
        "assignments": assignments,
        "default_route": default_route,
        "last_login_at": profile.last_login_at.isoformat() if profile and profile.last_login_at else None,
        "unread_notifications": unread_notifications,
    }


def notify_admins(title: str, message: str, category: str = "system", link: str = "/super-admin/dashboard", module_code: str | None = None):
    from django.contrib.auth import get_user_model
    from apps.admin_portal.models import AdminProfile

    User = get_user_model()
    qs = User.objects.filter(admin_profile__is_active=True, is_active=True)
    if module_code:
        super_ids = set(AdminProfile.objects.filter(is_super_admin=True, is_active=True).values_list("user_id", flat=True))
        mod_ids = set(
            AdminModuleAssignment.objects.filter(module__code=module_code, is_active=True).values_list(
                "admin_profile__user_id", flat=True
            )
        )
        qs = qs.filter(id__in=super_ids | mod_ids)
    for admin_user in qs.distinct():
        Notification.objects.create(
            user=admin_user,
            category=category,
            title=title[:180],
            message=message,
            link=link,
        )
