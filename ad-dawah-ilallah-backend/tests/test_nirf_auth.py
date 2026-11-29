from unittest.mock import patch

import pytest
import requests
from django.core.cache import caches
from rest_framework.test import APIClient

from accounts.models import NirfIdentity, Role, User
from accounts.nirf_views import SESSION_KEY, NirfProtocolCache
from nirf_login import NirfLogin
from tests.test_nirf_protocol import CLIENT_ID, ISSUER, SECRET, FakeNirf, claims_for, logout_claims


@pytest.fixture
def provider(settings):
    settings.NIRF_CLIENT_ID = CLIENT_ID
    settings.NIRF_CLIENT_SECRET = SECRET
    settings.NIRF_REDIRECT_URI = "https://api.example.com/api/accounts/auth/nirf/callback/"
    settings.FRONTEND_URL = "https://example.com"
    settings.CACHES = {
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "test-default"},
        "nirf_oidc": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "test-nirf"},
    }
    caches["nirf_oidc"].clear()
    fake = FakeNirf()
    session = requests.Session()
    session.mount("https://", fake)
    nirf = NirfLogin(CLIENT_ID, SECRET, settings.NIRF_REDIRECT_URI, cache=NirfProtocolCache(caches["nirf_oidc"]), session=session)
    with patch("accounts.nirf_views.client", return_value=nirf):
        yield fake


def start_and_finish(client, fake, subject="nirf-subject-1", **claims):
    start = client.get("/api/accounts/auth/nirf/start/?locale=bn")
    assert start.status_code == 302
    assert start.url.startswith(ISSUER + "/oauth/authorize?")
    pending = client.session[SESSION_KEY]["pending"]
    fake.id_token = lambda request: fake.sign(claims_for(pending, sub=subject, **claims))
    result = client.get(
        "/api/accounts/auth/nirf/callback/",
        {"code": "one-use-code", "state": pending["state"], "iss": ISSUER},
    )
    return result, pending


@pytest.mark.django_db
def test_nirf_first_signin_creates_staff_without_permissions_or_email_link(provider):
    existing = User.objects.create_superuser(username="existing-admin", password="Different-123!")
    existing.email = "staff@example.com"
    existing.save(update_fields=["email"])
    client = APIClient()
    result, _ = start_and_finish(client, provider, email="staff@example.com")

    assert result.status_code == 302 and result.url.endswith("/bn/mihwar7k2m?nirf=success")
    identity = NirfIdentity.objects.select_related("user").get(subject="nirf-subject-1")
    user = identity.user
    assert user.pk != existing.pk
    assert not user.is_staff and not user.is_superuser and not user.has_usable_password()
    assert user.institution_id is None
    assert not user.roles.exists() and not user.permission_codes
    assert user.email is None  # NIRF email is not verified; never use it to link.
    assert identity.staff_identifier == "STF-014"
    assert "access_token" in result.cookies and "refresh_token" in result.cookies

    me = client.get("/api/accounts/users/me/")
    assert me.status_code == 200
    assert me.data["is_nirf_staff"] is True
    assert me.data["permission_codes"] == []
    assert me.data["has_local_password"] is False
    assert client.get("/api/engagement/notifications/").status_code == 403

    # Self-profile edits remain available without an assigned application role.
    profile = client.patch(
        "/api/accounts/users/me/", {"full_name": "Updated Name"},
        format="json", HTTP_ORIGIN="http://testserver",
    )
    assert profile.status_code == 200
    assert profile.data["full_name"] == "Updated Name"
    password_attempt = client.patch(
        "/api/accounts/users/me/", {"password": "New-Pass-987654!"},
        format="json", HTTP_ORIGIN="http://testserver",
    )
    assert password_attempt.status_code == 200  # unsupported self-edit field is ignored
    admin_client = APIClient()
    admin_client.force_authenticate(existing)
    manager_attempt = admin_client.patch(
        f"/api/accounts/users/{user.pk}/", {"password": "New-Pass-987654!"}, format="json",
    )
    assert manager_attempt.status_code == 400
    user.refresh_from_db()
    assert not user.has_usable_password()

    # A subsequent role grant unlocks authorized features without changing the
    # person's external identity or granting a student role at signup.
    user.roles.add(Role.objects.get(code="instructor"))
    assert client.get("/api/engagement/notifications/").status_code == 200


@pytest.mark.django_db
def test_repeated_nirf_login_reuses_only_the_verified_subject(provider):
    client = APIClient()
    first, _ = start_and_finish(client, provider)
    assert first.url.endswith("nirf=success")
    user = NirfIdentity.objects.get(subject="nirf-subject-1").user
    user.full_name = "Local profile edit"
    user.save(update_fields=["full_name"])

    second, _ = start_and_finish(client, provider)
    assert second.url.endswith("nirf=success")
    assert NirfIdentity.objects.count() == 1
    user.refresh_from_db()
    assert user.full_name == "Local profile edit"


@pytest.mark.django_db
def test_callback_rejects_wrong_state_missing_issuer_and_replay(provider):
    client = APIClient()
    client.get("/api/accounts/auth/nirf/start/")
    pending = client.session[SESSION_KEY]["pending"]
    provider.id_token = lambda request: provider.sign(claims_for(pending))
    bad = client.get("/api/accounts/auth/nirf/callback/", {"code": "x", "state": "wrong", "iss": ISSUER})
    assert bad.url.endswith("nirf=failed")
    assert NirfIdentity.objects.count() == 0
    assert "access_token" not in bad.cookies

    client.get("/api/accounts/auth/nirf/start/")
    pending = client.session[SESSION_KEY]["pending"]
    missing = client.get("/api/accounts/auth/nirf/callback/", {"code": "x", "state": pending["state"]})
    assert missing.url.endswith("nirf=failed")
    assert NirfIdentity.objects.count() == 0

    success, pending = start_and_finish(client, provider)
    assert success.url.endswith("nirf=success")
    replay = client.get("/api/accounts/auth/nirf/callback/", {"code": "x", "state": pending["state"], "iss": ISSUER})
    assert replay.url.endswith("nirf=failed")


@pytest.mark.django_db
def test_nirf_backchannel_invalidates_access_and_refresh_and_rejects_replay(provider):
    client = APIClient()
    success, _ = start_and_finish(client, provider)
    assert success.url.endswith("nirf=success")
    assert client.get("/api/accounts/users/me/").status_code == 200

    message = provider.sign(logout_claims(sub="nirf-subject-1"), typ="logout+jwt")
    server = APIClient()
    assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": message}).status_code == 200
    assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": message}).status_code == 400
    assert client.get("/api/accounts/users/me/").status_code == 401
    refresh = client.post("/api/accounts/auth/refresh/", {}, format="json", HTTP_ORIGIN="http://testserver")
    assert refresh.status_code == 401
    assert refresh.cookies["access_token"]["max-age"] == 0
    assert refresh.cookies["refresh_token"]["max-age"] == 0


@pytest.mark.django_db
def test_nirf_backchannel_disconnect_removes_link_and_test_event_is_harmless(provider):
    client = APIClient()
    start_and_finish(client, provider)
    user = NirfIdentity.objects.get(subject="nirf-subject-1").user
    server = APIClient()
    test_message = provider.sign(logout_claims(sub="nirf-subject-1", nirf_reason="test"), typ="logout+jwt")
    assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": test_message}).status_code == 200
    assert client.get("/api/accounts/users/me/").status_code == 200

    disconnect = provider.sign(logout_claims(sub="nirf-subject-1", nirf_reason="disconnected"), typ="logout+jwt")
    assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": disconnect}).status_code == 200
    assert not NirfIdentity.objects.exists()
    user.refresh_from_db()
    assert not user.is_active
    assert client.get("/api/accounts/users/me/").status_code == 401


@pytest.mark.django_db
def test_failed_backchannel_database_write_can_be_retried(provider):
    browser = APIClient()
    start_and_finish(browser, provider)
    message = provider.sign(logout_claims(sub="nirf-subject-1"), typ="logout+jwt")
    server = APIClient()
    with patch("accounts.nirf_views.NirfIdentity.objects.filter", side_effect=RuntimeError("db down")):
        assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": message}).status_code == 503
    assert server.post("/api/accounts/auth/nirf/backchannel/", {"logout_token": message}).status_code == 200
    assert browser.get("/api/accounts/users/me/").status_code == 401


@pytest.mark.django_db
def test_disabled_local_nirf_user_cannot_sign_in_again(provider):
    client = APIClient()
    start_and_finish(client, provider)
    user = NirfIdentity.objects.get().user
    user.is_active = False
    user.save(update_fields=["is_active"])
    result, _ = start_and_finish(client, provider)
    assert result.url.endswith("nirf=failed")
    assert "access_token" not in result.cookies


@pytest.mark.django_db
def test_nirf_signout_clears_session_and_queues_provider_report(provider):
    client = APIClient()
    start_and_finish(client, provider)
    with patch("accounts.tasks.report_nirf_sign_out.delay") as report:
        response = client.post("/api/accounts/auth/logout/", {}, format="json", HTTP_ORIGIN="http://testserver")
    assert response.status_code == 200
    assert response.cookies["access_token"]["max-age"] == 0
    report.assert_called_once_with("nirf-subject-1")


@pytest.mark.django_db
def test_federated_account_cannot_gain_a_local_password_via_reset(provider):
    from django.contrib.auth.tokens import default_token_generator
    from django.utils.encoding import force_bytes
    from django.utils.http import urlsafe_base64_encode

    client = APIClient()
    start_and_finish(client, provider)
    user = NirfIdentity.objects.get(subject="nirf-subject-1").user
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    response = APIClient().post(
        "/api/accounts/auth/reset-password/",
        {"uid": uid, "token": token, "new_password": "New-Pass-987654!"}, format="json",
    )
    assert response.status_code == 400
    user.refresh_from_db()
    assert not user.has_usable_password()
