from rest_framework.permissions import BasePermission

from apps.admin_portal.models import AdminModuleAssignment, AdminProfile

MODULE_ROLE_MAP = {
    "shopping": "shopping_admin",
    "classifieds": "classifieds_admin",
    "b2b": "b2b_admin",
    "jobs": "jobs_admin",
    "matrimony": "matrimony_admin",
    "services": "services_admin",
    "training": "training_admin",
}

ALL_MODULE_ADMIN_ROLES = tuple(MODULE_ROLE_MAP.values())


def get_active_admin_profile(user):
    if not user or not user.is_authenticated or not user.is_active or user.is_suspended:
        return None
    profile = getattr(user, "admin_profile", None)
    if profile and profile.is_active:
        return profile
    if user.is_superuser:
        profile, _ = AdminProfile.objects.get_or_create(
            user=user,
            defaults={
                "admin_code": f"SA-{user.id:04d}",
                "title": "Super Administrator",
                "department": "Executive",
                "is_super_admin": True,
                "is_active": True,
            },
        )
        return profile if profile.is_active else None
    return None


def is_super_admin(user) -> bool:
    profile = get_active_admin_profile(user)
    if not profile:
        return False
    if profile.is_super_admin or user.is_superuser:
        return True
    return user.user_roles.filter(role__code="super_admin", status="approved").exists()


def get_assigned_module_codes(user) -> list[str]:
    profile = get_active_admin_profile(user)
    if not profile:
        return []
    if is_super_admin(user):
        return list(MODULE_ROLE_MAP.keys())
    return list(
        AdminModuleAssignment.objects.filter(
            admin_profile=profile,
            is_active=True,
            module__is_active=True,
        ).values_list("module__code", flat=True)
    )


def has_module_access(user, module_code: str, required_perm: str | None = None) -> bool:
    profile = get_active_admin_profile(user)
    if not profile:
        return False
    if is_super_admin(user):
        return True
    assignment = (
        AdminModuleAssignment.objects.filter(
            admin_profile=profile,
            module__code=module_code,
            is_active=True,
        )
        .select_related("module")
        .prefetch_related("permissions")
        .first()
    )
    if not assignment:
        return False
    expected_role = MODULE_ROLE_MAP.get(module_code)
    if expected_role:
        has_role = user.user_roles.filter(role__code=expected_role, status="approved").exists()
        if not has_role:
            return False
    if required_perm:
        perm_codes = set(assignment.permissions.values_list("code", flat=True))
        if perm_codes and required_perm not in perm_codes:
            return False
    return True


class IsAnyAdmin(BasePermission):
    message = "Administrator privileges required."

    def has_permission(self, request, view):
        profile = get_active_admin_profile(request.user)
        if not profile:
            return False
        return is_super_admin(request.user) or len(get_assigned_module_codes(request.user)) > 0


class IsSuperAdmin(BasePermission):
    message = "Super Admin privileges required for this action."

    def has_permission(self, request, view):
        return is_super_admin(request.user)


class HasModuleAccess(BasePermission):
    message = "You do not have permission to access this module."

    def has_permission(self, request, view):
        module_code = getattr(view, "module_code", None)
        if not module_code:
            return is_super_admin(request.user)
        required_perm = getattr(view, "required_perm", None)
        allowed = has_module_access(request.user, module_code, required_perm=required_perm)
        if not allowed and request.user and request.user.is_authenticated:
            from apps.admin_portal.services import log_admin_activity

            log_admin_activity(
                actor=request.user,
                module_code=module_code,
                action="unauthorized_access_attempt",
                target_type="endpoint",
                description=f"Denied {request.method} {request.path} for {request.user.email}",
                request=request,
            )
        return allowed
