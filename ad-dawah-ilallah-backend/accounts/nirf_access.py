"""Restrictions for local sessions created through NIRF."""
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied

from .models import NirfIdentity

NIRF_SESSION_CLAIM = "nirf_session_version"

# A new NIRF staff account may only manage its own profile until a local
# administrator assigns permissions. Authentication endpoints stay usable.
PENDING_ALLOWED_PATHS = frozenset({
    "/api/accounts/users/me/",
    "/api/accounts/users/initiate-profile-photo-upload/",
    "/api/accounts/users/confirm-profile-photo-upload/",
})


def validate_nirf_session(token):
    version = token.get(NIRF_SESSION_CLAIM)
    if version is None:
        return  # Existing local-password sessions use the original flow.
    user_id = token.get("user_id")
    if isinstance(version, bool) or not isinstance(version, int) or not user_id:
        raise AuthenticationFailed("Session is no longer valid.")
    if not NirfIdentity.objects.filter(user_id=user_id, session_version=version).exists():
        raise AuthenticationFailed("Session is no longer valid.")


def restrict_pending_staff(user, path):
    if path.startswith("/api/accounts/auth/") or path in PENDING_ALLOWED_PATHS:
        return
    identity = getattr(user, "nirf_identity", None)
    if identity and not user.is_super_admin and not user.permission_codes:
        raise PermissionDenied("Your staff account is awaiting access assignment.")
