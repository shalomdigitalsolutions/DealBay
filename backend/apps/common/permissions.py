from rest_framework.permissions import BasePermission, SAFE_METHODS


def user_has_role(user, role_codes) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    if isinstance(role_codes, str):
        role_codes = [role_codes]
    return user.user_roles.filter(role__code__in=role_codes, status="approved").exists()


class IsAdminOrModerator(BasePermission):
    """Allows superusers, staff admins, moderators, or support staff with approved admin roles."""

    ADMIN_ROLES = ("admin", "super_admin", "moderator", "support_staff")

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.is_staff:
            return True
        return user_has_role(user, self.ADMIN_ROLES)


class IsOwnerOrAdmin(BasePermission):
    def has_object_permission(self, request, view, obj):
        if IsAdminOrModerator().has_permission(request, view):
            return True
        owner = getattr(obj, "user", None) or getattr(obj, "owner", None) or getattr(obj, "created_by", None)
        if owner is not None:
            return owner == request.user
        return obj == request.user


class ReadOnlyOrOwner(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return IsOwnerOrAdmin().has_object_permission(request, view, obj)


class HasApprovedRole(BasePermission):
    required_roles = ()

    def has_permission(self, request, view):
        roles = getattr(view, "required_roles", self.required_roles)
        if not roles:
            return request.user and request.user.is_authenticated
        return user_has_role(request.user, roles)
