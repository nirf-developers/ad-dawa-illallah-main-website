"""NIRF staff sign-in, just-in-time provisioning and back-channel logout."""
import logging
import uuid
from datetime import timedelta
from urllib.parse import urlsplit

from django.conf import settings
from django.core.cache import caches
from django.db import IntegrityError, transaction
from django.db.models import F
from django.http import HttpResponse, HttpResponseRedirect, JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.auth_views import _set_auth_cookies
from accounts.models import NirfIdentity, NirfLogoutReceipt, User
from accounts.nirf_access import NIRF_SESSION_CLAIM
from nirf_login import NirfLogin, NirfLoginError

logger = logging.getLogger(__name__)
NIRF_ISSUER = "https://accounts.nirf.org.bd"
SESSION_KEY = "nirf_pending_login"
ALLOWED_LOCALES = {"bn", "en"}


class NirfProtocolCache:
    """Redis for provider keys; transactional database receipts for replay.

    The receipt is written within the same transaction as session revocation,
    so a worker crash cannot consume a logout message without revoking it.
    """

    def __init__(self, cache):
        self.cache = cache

    def get(self, key):
        return self.cache.get(key)

    def set(self, key, value, timeout):
        return self.cache.set(key, value, timeout)

    def add(self, key, value, timeout):
        prefix = "nirf-login:jti:"
        if not key.startswith(prefix):
            return self.cache.add(key, value, timeout)
        try:
            with transaction.atomic():
                NirfLogoutReceipt.objects.create(
                    digest=key[len(prefix):],
                    # The provider's verified iat is at most 10 minutes old;
                    # 15 minutes also covers the verifier's clock leeway.
                    expires_at=timezone.now() + timedelta(minutes=15),
                )
            return True
        except IntegrityError:
            return False


def configured():
    uri = urlsplit(settings.NIRF_REDIRECT_URI)
    allowed_scheme = uri.scheme == "https" or (
        settings.DEBUG and uri.scheme == "http" and uri.hostname in {"localhost", "127.0.0.1"}
    )
    return bool(settings.NIRF_CLIENT_ID and settings.NIRF_CLIENT_SECRET and allowed_scheme and uri.netloc)


def client():
    return NirfLogin(
        client_id=settings.NIRF_CLIENT_ID,
        client_secret=settings.NIRF_CLIENT_SECRET,
        redirect_uri=settings.NIRF_REDIRECT_URI,
        issuer=NIRF_ISSUER,
        scopes=["profile", "staff_id"],
        cache=NirfProtocolCache(caches["nirf_oidc"]),
    )


def frontend_redirect(locale, outcome):
    locale = locale if locale in ALLOWED_LOCALES else "bn"
    return HttpResponseRedirect(f"{settings.FRONTEND_URL}/{locale}/mihwar7k2m?nirf={outcome}")


def provision_identity(claims):
    """Create a role-free user for a verified subject; never match by email/name."""
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject or len(subject) > 255:
        raise ValueError("Invalid NIRF subject")
    existing = NirfIdentity.objects.select_related("user").filter(subject=subject).first()
    if existing:
        return existing

    display_name = claims.get("name")
    if not isinstance(display_name, str) or not display_name.strip():
        display_name = "NIRF Staff"
    staff_id = claims.get("staff_id")
    staff_id = staff_id.strip()[:100] if isinstance(staff_id, str) else ""

    try:
        # The savepoint rolls back the new user too if two first logins race.
        with transaction.atomic():
            user = User.objects.create_user(
                username=f"nirf_{uuid.uuid4().hex}",
                full_name=display_name.strip()[:150],
            )
            return NirfIdentity.objects.create(user=user, subject=subject, staff_identifier=staff_id)
    except IntegrityError:
        # Only a competing verified login for this same subject may be reused.
        existing = NirfIdentity.objects.select_related("user").filter(subject=subject).first()
        if existing is None:
            raise
        return existing


@never_cache
@require_GET
def nirf_status(request):
    return JsonResponse({"enabled": configured()})


@never_cache
@require_GET
def nirf_start(request):
    locale = request.GET.get("locale", "bn")
    locale = locale if locale in ALLOWED_LOCALES else "bn"
    if not configured():
        return frontend_redirect(locale, "unavailable")
    try:
        url, pending = client().start()
        # The IdP returns on a top-level GET; Django's session cookie is Lax.
        request.session[SESSION_KEY] = {"pending": pending, "locale": locale}
        return HttpResponseRedirect(url)
    except Exception:
        logger.warning("NIRF sign-in could not be started")
        return frontend_redirect(locale, "unavailable")


@never_cache
@require_GET
def nirf_callback(request):
    state = request.session.pop(SESSION_KEY, None)
    locale = state.get("locale", "bn") if isinstance(state, dict) else "bn"
    pending = state.get("pending") if isinstance(state, dict) else None
    # RFC 9207: require a single, exact issuer and state, not just a matching
    # signed token. Never reflect a provider error or code into the browser.
    if (
        not configured()
        or len(request.GET.getlist("state")) != 1
        or request.GET.getlist("iss") != [NIRF_ISSUER]
        or len(request.GET.getlist("code")) > 1
    ):
        return frontend_redirect(locale, "failed")
    try:
        claims = client().finish(request.GET, pending)
        identity = provision_identity(claims)
        user = identity.user
        if not user.is_active:
            return frontend_redirect(locale, "failed")
        # Rotate the session identifier before establishing the local session.
        request.session.cycle_key()
        refresh = RefreshToken.for_user(user)
        refresh[NIRF_SESSION_CLAIM] = identity.session_version
        response = frontend_redirect(locale, "success")
        return _set_auth_cookies(response, access=refresh.access_token, refresh=refresh)
    except (NirfLoginError, ValueError):
        return frontend_redirect(locale, "failed")
    except Exception:
        logger.warning("NIRF sign-in could not be completed")
        return frontend_redirect(locale, "unavailable")


@csrf_exempt
@never_cache
@require_POST
def nirf_backchannel(request):
    if not configured():
        return HttpResponse(status=503)
    try:
        with transaction.atomic():
            claims = client().verify_logout_token(request.POST.get("logout_token", ""))
            if claims.get("nirf_reason") == "test":
                return HttpResponse(status=200)
            identities = NirfIdentity.objects.filter(subject=claims["sub"])
            if claims.get("nirf_reason") == "disconnected":
                # The detached, NIRF-only account must not become eligible
                # for local password reset just because its link is gone.
                User.objects.filter(nirf_identity__in=identities).update(is_active=False)
                identities.delete()  # Missing identity also revokes NIRF JWTs.
            else:
                identities.update(session_version=F("session_version") + 1)
            return HttpResponse(status=200)
    except NirfLoginError:
        return HttpResponse(status=400)
    except Exception:
        # The database transaction rolls back the replay receipt too, allowing
        # the provider to retry if a worker or database operation fails.
        logger.warning("NIRF back-channel logout could not be processed")
        return HttpResponse(status=503)
