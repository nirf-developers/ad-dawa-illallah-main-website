"""
Data-scope resolution for the academics/LMS endpoints.

Every queryset that exposes institution data asks `user_scope(user)` which
slice of data the caller may see. The answer is derived from *permissions*,
never from role display names, so renaming a role can't silently widen or
narrow access.

- SCOPE_ALL:         Django superuser or `super_admin` role - every institution.
- SCOPE_INSTITUTION: holds the staff-level `COURSES_VIEW` permission - all data
                     inside their own institution (and none if they have no
                     institution).
- SCOPE_LEARNER:     anyone else (typically the student role with
                     `LEARNER_ACCESS`) - only rows tied to their own
                     enrollments / submissions / attendance.
"""

SCOPE_ALL = "all"
SCOPE_INSTITUTION = "institution"
SCOPE_LEARNER = "learner"

STAFF_VIEW_PERMISSION = "COURSES_VIEW"
LEARNER_PERMISSION = "LEARNER_ACCESS"


def user_scope(user, staff_permission: str = STAFF_VIEW_PERMISSION) -> str:
    if user.is_superuser or getattr(user, "is_super_admin", False):
        return SCOPE_ALL
    if user.has_permission_code(staff_permission):
        return SCOPE_INSTITUTION
    return SCOPE_LEARNER


def is_platform_admin(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.is_superuser or getattr(user, "is_super_admin", False))
    )


def has_nirf_global_scope(user, *permission_codes) -> bool:
    """NIRF staff may use only explicitly granted permissions across institutions.

    This is deliberately separate from super-admin status and never grants a
    permission. Callers must name the permission relevant to the operation.
    """
    return bool(
        user and user.is_authenticated and user.is_active
        and getattr(user, "nirf_identity", None)
        and any(user.has_permission_code(code) for code in permission_codes if code != LEARNER_PERMISSION)
    )


def nirf_global_view_scope(request, view) -> bool:
    """Use only with views already protected by HasPermissionCode."""
    if not request or not view:
        return False
    from accounts.permissions import HasPermissionCode
    check = HasPermissionCode()
    codes = check.get_required_permissions(request, view)
    return bool(codes and check.has_permission(request, view) and has_nirf_global_scope(request.user, *codes))


def same_institution(user, institution_id) -> bool:
    """True if `institution_id` is within the caller's reach."""
    if is_platform_admin(user):
        return True
    return institution_id is not None and institution_id == user.institution_id
