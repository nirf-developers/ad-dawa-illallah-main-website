from unittest.mock import patch

import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken

from accounts.models import Permission, Role, User


ACADEMIC_LOGIN = "/api/accounts/auth/login/"
STAFF_LOGIN = "/api/accounts/auth/login/mihwar7k2m/"
PASSWORD = "Pass-w0rd-123"


@pytest.fixture
def login_client():
    # Isolate portal behavior from the external CAPTCHA and rate-limit cache.
    with patch("accounts.auth_views.verify_turnstile", return_value=True), patch(
        "accounts.views.verify_turnstile", return_value=True
    ), patch(
        "rest_framework.throttling.ScopedRateThrottle.allow_request", return_value=True
    ):
        yield APIClient()


def login(client, url, username, password=PASSWORD):
    return client.post(
        url,
        {"username": username, "password": password, "cf_turnstile_response": "test"},
        format="json",
    )


@pytest.mark.parametrize(
    "account,url,expected",
    [
        ("student_a", ACADEMIC_LOGIN, 200),
        ("instructor_a", ACADEMIC_LOGIN, 200),
        ("admin_a", ACADEMIC_LOGIN, 401),
        ("super_admin", ACADEMIC_LOGIN, 401),
        ("student_a", STAFF_LOGIN, 401),
        ("instructor_a", STAFF_LOGIN, 401),
        ("admin_a", STAFF_LOGIN, 200),
        ("super_admin", STAFF_LOGIN, 200),
    ],
)
def test_role_restrictions_are_enforced_before_issuing_tokens(
    request, login_client, account, url, expected
):
    user = request.getfixturevalue(account)
    before = OutstandingToken.objects.count()
    response = login(login_client, url, user.username)

    assert response.status_code == expected
    if expected == 200:
        assert "access_token" in response.cookies
        assert "refresh_token" in response.cookies
        assert OutstandingToken.objects.count() == before + 1
    else:
        assert response.data["detail"] == "Invalid credentials."
        assert "access_token" not in response.cookies
        assert "refresh_token" not in response.cookies
        assert OutstandingToken.objects.count() == before


def test_teacher_with_administrative_role_can_use_both_portals(login_client, instructor_a):
    instructor_a.roles.add(Role.objects.get(code="institution_admin"))

    assert login(login_client, ACADEMIC_LOGIN, instructor_a.username).status_code == 200
    login_client.cookies.clear()
    assert login(login_client, STAFF_LOGIN, instructor_a.username).status_code == 200


def test_custom_staff_role_must_grant_a_permission(login_client, instructor_a):
    staff_role = Role.objects.create(name="Finance Staff")
    instructor_a.roles.add(staff_role)
    assert login(login_client, STAFF_LOGIN, instructor_a.username).status_code == 401

    staff_role.permissions.add(Permission.objects.get(code="BILLING_VIEW"))
    assert login(login_client, STAFF_LOGIN, instructor_a.username).status_code == 200


def test_django_superuser_can_use_staff_portal_without_an_assigned_role(login_client):
    user = User.objects.create_superuser(username="first-admin", password=PASSWORD)
    assert login(login_client, STAFF_LOGIN, user.username).status_code == 200
    login_client.cookies.clear()
    assert login(login_client, ACADEMIC_LOGIN, user.username).status_code == 401


def test_django_staff_account_without_a_role_sees_its_staff_status(login_client):
    user = User.objects.create_user(username="ops-staff", password=PASSWORD, is_staff=True)
    assert login(login_client, STAFF_LOGIN, user.username).status_code == 200
    response = login_client.get("/api/accounts/users/me/")
    assert response.status_code == 200
    assert response.data["is_staff"] is True


def test_staff_flag_cannot_be_assigned_by_public_registration(login_client):
    response = login_client.post(
        "/api/accounts/users/",
        {
            "username": "self-registered",
            "full_name": "Self Registered",
            "password": PASSWORD,
            "is_staff": True,
            "cf_turnstile_response": "test",
        },
        format="json",
    )
    assert response.status_code == 201
    assert User.objects.get(username="self-registered").is_staff is False


@pytest.mark.parametrize("url", [ACADEMIC_LOGIN, STAFF_LOGIN])
def test_invalid_password_uses_the_same_error(login_client, student_a, url):
    response = login(login_client, url, student_a.username, password="wrong")
    assert response.status_code == 401
    assert response.data["detail"] == "Invalid credentials."
