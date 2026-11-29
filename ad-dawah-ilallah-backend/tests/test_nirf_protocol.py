"""Login with NIRF for Python: every check, against a stand-in NIRF that signs real RS256 tokens."""

from __future__ import annotations

import hashlib
import json
import time
import uuid
from typing import Any, Callable
from urllib.parse import parse_qs, urlparse

import pytest
import requests
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from requests.adapters import BaseAdapter

from nirf_login import NirfLogin, NirfLoginError
from nirf_login.client import LOGOUT_EVENT
from nirf_login.jwt import b64url_encode

ISSUER = "https://accounts.nirf.org.bd"
CLIENT_ID = "nirf_0123456789abcdef01234567"
SECRET = "nirfsec_test"
CALLBACK = "https://chat.example.org/auth/nirf/callback"


class FakeNirf(BaseAdapter):
    """Answers NIRF's addresses inside requests, and records what was sent."""

    def __init__(self) -> None:
        super().__init__()
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.kid = "key-1"
        self.sent: list[requests.PreparedRequest] = []
        self.id_token: Callable[[requests.PreparedRequest], str] | None = None
        self.jwks_calls = 0

    def jwk(self) -> dict[str, Any]:
        numbers = self.key.public_key().public_numbers()
        to_bytes = lambda value: value.to_bytes((value.bit_length() + 7) // 8, "big")  # noqa: E731
        return {"kty": "RSA", "kid": self.kid, "alg": "RS256", "use": "sig", "n": b64url_encode(to_bytes(numbers.n)), "e": b64url_encode(to_bytes(numbers.e))}

    def sign(self, claims: dict[str, Any], typ: str = "JWT", kid: str | None = None, key: Any = None, alg: str = "RS256") -> str:
        head = b64url_encode(json.dumps({"alg": alg, "typ": typ, "kid": kid or self.kid}).encode())
        body = b64url_encode(json.dumps(claims).encode())
        signature = (key or self.key).sign(f"{head}.{body}".encode(), padding.PKCS1v15(), hashes.SHA256())
        return f"{head}.{body}.{b64url_encode(signature)}"

    def send(self, request, **kwargs):  # type: ignore[override]
        self.sent.append(request)
        path = urlparse(request.url).path
        if path == "/.well-known/openid-configuration":
            return self._json({"issuer": ISSUER, "authorization_endpoint": ISSUER + "/oauth/authorize", "token_endpoint": ISSUER + "/oauth/token",
                               "jwks_uri": ISSUER + "/oauth/jwks", "nirf_events_endpoint": ISSUER + "/oauth/events",
                               "nirf_disconnect_endpoint": ISSUER + "/oauth/disconnect"})
        if path == "/oauth/jwks":
            self.jwks_calls += 1
            return self._json({"keys": [self.jwk()]})
        if path == "/oauth/token":
            assert self.id_token is not None
            return self._json({"id_token": self.id_token(request), "access_token": "x", "token_type": "Bearer"})
        if path in ("/oauth/events", "/oauth/disconnect"):
            return self._json({}, 202)
        return self._json({}, 404)

    def close(self) -> None:
        pass

    @staticmethod
    def _json(body: dict[str, Any], status: int = 200) -> requests.Response:
        response = requests.Response()
        response.status_code = status
        response._content = json.dumps(body).encode()
        response.headers["Content-Type"] = "application/json"
        return response


@pytest.fixture()
def nirf() -> FakeNirf:
    return FakeNirf()


@pytest.fixture()
def client(nirf: FakeNirf) -> NirfLogin:
    session = requests.Session()
    session.mount("https://", nirf)
    return NirfLogin(CLIENT_ID, SECRET, CALLBACK, issuer=ISSUER, scopes=["profile", "staff_id"], session=session)


def claims_for(pending: dict[str, Any], **changes: Any) -> dict[str, Any]:
    now = int(time.time())
    return {"iss": ISSUER, "aud": CLIENT_ID, "sub": "a3f1c2de-14", "nonce": pending["nonce"], "iat": now, "exp": now + 300,
            "name": "Rahima Akter", "staff_id": "STF-014", **changes}


def test_start_sends_the_person_to_nirf_with_pkce(client: NirfLogin) -> None:
    url, pending = client.start()
    query = {key: values[0] for key, values in parse_qs(urlparse(url).query).items()}
    assert url.startswith(ISSUER + "/oauth/authorize?")
    assert query["client_id"] == CLIENT_ID and query["redirect_uri"] == CALLBACK and query["response_type"] == "code"
    assert query["scope"] == "openid profile staff_id"
    assert query["state"] == pending["state"] and query["nonce"] == pending["nonce"]
    assert query["code_challenge_method"] == "S256"
    assert query["code_challenge"] == b64url_encode(hashlib.sha256(pending["verifier"].encode()).digest())


def test_finish_returns_the_verified_identity(client: NirfLogin, nirf: FakeNirf) -> None:
    _, pending = client.start()
    nirf.id_token = lambda request: nirf.sign(claims_for(pending))
    identity = client.finish({"code": "abc", "state": pending["state"], "iss": ISSUER}, pending)
    assert identity["sub"] == "a3f1c2de-14" and identity["staff_id"] == "STF-014"
    token_request = next(request for request in nirf.sent if request.url.endswith("/oauth/token"))
    form = parse_qs(token_request.body)
    assert form["code_verifier"] == [pending["verifier"]] and form["redirect_uri"] == [CALLBACK]
    assert token_request.headers["Authorization"].startswith("Basic ") and "client_secret" not in form


@pytest.mark.parametrize(
    "case",
    ["another key", "another issuer", "another app", "expired", "another sign-in", "unknown key", "another algorithm", "garbage"],
)
def test_only_tokens_nirf_signed_for_this_sign_in_are_accepted(client: NirfLogin, nirf: FakeNirf, case: str) -> None:
    _, pending = client.start()
    stranger = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    now = int(time.time())
    tokens = {
        "another key": lambda: nirf.sign(claims_for(pending), key=stranger),
        "another issuer": lambda: nirf.sign(claims_for(pending, iss="https://evil.example")),
        "another app": lambda: nirf.sign(claims_for(pending, aud="nirf_someone_else")),
        "expired": lambda: nirf.sign(claims_for(pending, iat=now - 500, exp=now - 200)),
        "another sign-in": lambda: nirf.sign(claims_for(pending, nonce="other")),
        "unknown key": lambda: nirf.sign(claims_for(pending), kid="unknown"),
        "another algorithm": lambda: nirf.sign(claims_for(pending), alg="HS256"),
        "garbage": lambda: "not.a.token",
    }
    nirf.id_token = lambda request: tokens[case]()
    with pytest.raises(NirfLoginError) as error:
        client.finish({"code": "abc", "state": pending["state"]}, pending)
    assert error.value.reason == "failed"


def test_answers_that_do_not_belong_to_this_sign_in_are_refused(client: NirfLogin) -> None:
    _, pending = client.start()
    for params, pending_value, reason in [
        ({"code": "x", "state": "made-up"}, pending, "expired"),
        ({"code": "x", "state": pending["state"]}, None, "expired"),
        ({"code": "x", "state": pending["state"]}, {**pending, "created_at": int(time.time()) - 700}, "expired"),
        ({"error": "access_denied", "state": pending["state"]}, pending, "cancelled"),
        ({"error": "server_error", "state": pending["state"]}, pending, "failed"),
        ({"code": "x", "state": pending["state"], "iss": "https://evil.example"}, pending, "failed"),
        ({"state": pending["state"]}, pending, "failed"),
    ]:
        with pytest.raises(NirfLoginError) as error:
            client.finish(params, pending_value)
        assert error.value.reason == reason, params


def test_a_new_nirf_signing_key_is_fetched_once(client: NirfLogin, nirf: FakeNirf) -> None:
    _, pending = client.start()
    nirf.id_token = lambda request: nirf.sign(claims_for(pending))
    client.finish({"code": "a", "state": pending["state"]}, pending)
    nirf.key, nirf.kid = rsa.generate_private_key(public_exponent=65537, key_size=2048), "key-2"
    _, pending = client.start()
    nirf.id_token = lambda request: nirf.sign(claims_for(pending))
    assert client.finish({"code": "b", "state": pending["state"]}, pending)["sub"] == "a3f1c2de-14"
    assert nirf.jwks_calls == 2


def test_a_discovery_document_from_elsewhere_is_refused(nirf: FakeNirf) -> None:
    session = requests.Session()
    session.mount("https://", nirf)
    other = NirfLogin(CLIENT_ID, SECRET, CALLBACK, issuer="https://accounts.example.org", session=session)
    with pytest.raises(NirfLoginError):
        other.start()


def test_not_configured() -> None:
    with pytest.raises(NirfLoginError) as error:
        NirfLogin("", "", CALLBACK).start()
    assert error.value.reason == "not_configured"


def logout_claims(**changes: Any) -> dict[str, Any]:
    now = int(time.time())
    return {"iss": ISSUER, "aud": CLIENT_ID, "sub": "a3f1c2de-14", "iat": now, "exp": now + 120, "jti": str(uuid.uuid4()),
            "events": {LOGOUT_EVENT: {}}, "nirf_reason": "removed", **changes}


def test_sign_out_messages_are_verified_and_work_once(client: NirfLogin, nirf: FakeNirf) -> None:
    token = nirf.sign(logout_claims(), typ="logout+jwt")
    assert client.verify_logout_token(token)["nirf_reason"] == "removed"
    with pytest.raises(NirfLoginError):
        client.verify_logout_token(token)
    for bad in [
        nirf.sign(logout_claims(), typ="JWT"),
        nirf.sign(logout_claims(nonce="x"), typ="logout+jwt"),
        nirf.sign(logout_claims(events={}), typ="logout+jwt"),
        nirf.sign(logout_claims(aud="nirf_someone_else"), typ="logout+jwt"),
        nirf.sign(logout_claims(jti=""), typ="logout+jwt"),
        "forged",
    ]:
        with pytest.raises(NirfLoginError):
            client.verify_logout_token(bad)


def test_disconnect_and_sign_out_reports_reach_nirf_and_never_raise(client: NirfLogin, nirf: FakeNirf) -> None:
    client.disconnect("a3f1c2de-14")
    client.report_sign_out("a3f1c2de-14")
    posts = [request for request in nirf.sent if request.method == "POST"]
    assert [urlparse(request.url).path for request in posts] == ["/oauth/disconnect", "/oauth/events"]
    assert parse_qs(posts[1].body) == {"sub": ["a3f1c2de-14"], "event": ["signed_out"]}
    assert all(request.headers["Authorization"].startswith("Basic ") for request in posts)
    offline = NirfLogin(CLIENT_ID, SECRET, CALLBACK, issuer="https://127.0.0.1:9", timeout=0.5)
    offline.report_sign_out("x")
    offline.disconnect("x")
