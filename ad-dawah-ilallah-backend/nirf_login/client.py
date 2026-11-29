"""Talks to NIRF: sends the person there, checks what comes back, verifies NIRF's signed tokens."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
import time
from typing import Any, Mapping, Optional, Protocol
from urllib.parse import quote, urlencode

import requests

from .errors import NirfLoginError
from .jwt import b64url_encode, parse, verify_rs256

LOGOUT_EVENT = "http://schemas.openid.net/event/backchannel-logout"


class Cache(Protocol):
    """Anything with these three methods: Django's cache, Flask-Caching, or MemoryCache."""

    def get(self, key: str) -> Any: ...

    def set(self, key: str, value: Any, timeout: int) -> Any: ...

    def add(self, key: str, value: Any, timeout: int) -> bool: ...


class MemoryCache:
    """A cache for one process. With several workers, pass a shared cache (Redis, Django's cache)
    so a sign-out message cannot be replayed to another worker."""

    def __init__(self) -> None:
        self._items: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Any:
        with self._lock:
            item = self._items.get(key)
            if item is None or item[0] < time.time():
                self._items.pop(key, None)
                return None
            return item[1]

    def set(self, key: str, value: Any, timeout: int) -> None:
        with self._lock:
            self._items[key] = (time.time() + timeout, value)

    def add(self, key: str, value: Any, timeout: int) -> bool:
        with self._lock:
            item = self._items.get(key)
            if item is not None and item[0] >= time.time():
                return False
            self._items[key] = (time.time() + timeout, value)
            return True


class NirfLogin:
    """Login with NIRF for one project.

    ``start()`` gives the address to send the person to and what to keep in their session;
    ``finish()`` checks NIRF's answer and returns the verified identity. ``identity["sub"]`` is
    NIRF's ID for that person in your project: store it to link the person to your own account.
    """

    LEEWAY = 60
    PENDING_SECONDS = 600

    def __init__(
        self,
        client_id: str,
        client_secret: str,
        redirect_uri: str,
        issuer: str = "https://accounts.nirf.org.bd",
        scopes: tuple[str, ...] | list[str] = ("openid", "profile", "staff_id"),
        cache: Optional[Cache] = None,
        session: Optional[requests.Session] = None,
        timeout: float = 10,
    ) -> None:
        self.client_id = client_id or ""
        self.client_secret = client_secret or ""
        self.redirect_uri = redirect_uri
        self.issuer = issuer.rstrip("/")
        self.scopes = ["openid", *[scope for scope in scopes if scope != "openid"]]
        self.cache: Cache = cache if cache is not None else MemoryCache()
        self.http = session or requests.Session()
        self.timeout = timeout

    # ----- Signing in ---------------------------------------------------------------------

    def configured(self) -> bool:
        return bool(self.client_id and self.client_secret)

    def start(self, prompt: Optional[str] = None) -> tuple[str, dict[str, Any]]:
        """The address of NIRF's sign-in page, and what to keep in the person's session.

        Keep the second value (for example keyed by ``pending["state"]``) and pass it to
        ``finish()``. It is valid for ten minutes and must be used once.
        """
        if not self.configured():
            raise NirfLoginError("not_configured")
        pending = {
            "state": secrets.token_urlsafe(32),
            "nonce": secrets.token_urlsafe(32),
            "verifier": secrets.token_urlsafe(48),
            "created_at": int(time.time()),
        }
        challenge = b64url_encode(hashlib.sha256(pending["verifier"].encode("ascii")).digest())
        query = {
            "response_type": "code",
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "scope": " ".join(self.scopes),
            "state": pending["state"],
            "nonce": pending["nonce"],
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
        if prompt:
            query["prompt"] = prompt
        return self._discovery()["authorization_endpoint"] + "?" + urlencode(query, quote_via=quote), pending

    def finish(self, params: Mapping[str, Any], pending: Optional[Mapping[str, Any]]) -> dict[str, Any]:
        """Checks NIRF's answer (the callback's query parameters) and returns the verified claims."""
        state = _first(params.get("state"))
        if (
            not isinstance(pending, Mapping)
            or not isinstance(state, str)
            or not hmac.compare_digest(str(pending.get("state", "")), state)
            or int(pending.get("created_at", 0)) < time.time() - self.PENDING_SECONDS
        ):
            raise NirfLoginError("expired")
        error = _first(params.get("error"))
        if isinstance(error, str):
            raise NirfLoginError("cancelled" if error == "access_denied" else "failed")
        # RFC 9207: the answer must come from NIRF itself.
        issuer = _first(params.get("iss"))
        if issuer is not None and issuer != self.issuer:
            raise NirfLoginError("failed")
        code = _first(params.get("code"))
        if not isinstance(code, str) or not code:
            raise NirfLoginError("failed")
        try:
            response = self.http.post(
                self._discovery()["token_endpoint"],
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": self.redirect_uri,
                    "code_verifier": str(pending.get("verifier", "")),
                },
                auth=(quote(self.client_id, safe=""), quote(self.client_secret, safe="")),
                headers={"Accept": "application/json"},
                timeout=self.timeout,
                allow_redirects=False,
            )
            data = response.json() if response.ok else None
        except (requests.RequestException, ValueError):
            raise NirfLoginError("failed") from None
        id_token = data.get("id_token") if isinstance(data, dict) else None
        if not isinstance(id_token, str):
            raise NirfLoginError("failed")
        claims = self._verify(id_token, None)
        if not hmac.compare_digest(str(pending.get("nonce", "")), str(claims.get("nonce", ""))):
            raise NirfLoginError("failed")
        if not isinstance(claims.get("sub"), str) or not claims["sub"]:
            raise NirfLoginError("failed")
        return claims

    # ----- Signing out ---------------------------------------------------------------------

    def verify_logout_token(self, token: str) -> dict[str, Any]:
        """NIRF's back-channel sign-out message (OpenID Connect Back-Channel Logout 1.0).

        Returns the claims: end the sessions of the person whose ``sub`` this is. If
        ``claims.get("nirf_reason") == "disconnected"`` they disconnected your project on the NIRF
        website, so also remove the link. Answer 200; answer 400 when this raises.
        """
        claims = self._verify(token if isinstance(token, str) else "", "logout+jwt")
        events = claims.get("events")
        jti = claims.get("jti")
        if (
            not isinstance(events, dict)
            or LOGOUT_EVENT not in events
            or "nonce" in claims
            or not isinstance(claims.get("sub"), str)
            or not isinstance(jti, str)
            or not jti
        ):
            raise NirfLoginError("failed", "Not a logout token.")
        if not self.cache.add("nirf-login:jti:" + hashlib.sha256(jti.encode()).hexdigest(), True, 600):
            raise NirfLoginError("failed", "This logout token was already used.")
        return claims

    def disconnect(self, subject: str) -> None:
        """The person disconnected NIRF in your project: NIRF ends the connection too. Best effort."""
        self._notify(self._discovery_value("nirf_disconnect_endpoint", "/oauth/disconnect"), {"sub": subject})

    def report_sign_out(self, subject: str) -> None:
        """Tells NIRF the person signed out of your project, for the Super Admin's dashboard. Best effort."""
        self._notify(self._discovery_value("nirf_events_endpoint", "/oauth/events"), {"sub": subject, "event": "signed_out"})

    # ----- Internals ------------------------------------------------------------------------

    def _verify(self, token: str, typ: Optional[str]) -> dict[str, Any]:
        header, claims, signed, signature = parse(token)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str):
            raise NirfLoginError("failed")
        if typ is not None and header.get("typ") != typ:
            raise NirfLoginError("failed")
        key = self._key(header["kid"])
        now = int(time.time())
        audience = claims.get("aud")
        audience_ok = self.client_id in audience if isinstance(audience, list) else audience == self.client_id
        if (
            key is None
            or not verify_rs256(signed, signature, key)
            or claims.get("iss") != self.issuer
            or not audience_ok
            or not isinstance(claims.get("exp"), int)
            or claims["exp"] < now - self.LEEWAY
            or not isinstance(claims.get("iat"), int)
            or claims["iat"] > now + self.LEEWAY
            or claims["iat"] < now - 600
        ):
            raise NirfLoginError("failed")
        return claims

    def _key(self, kid: str) -> Optional[dict[str, Any]]:
        # Looks once more when NIRF has changed its signing key.
        for fresh in (False, True):
            for key in self._jwks(fresh):
                if isinstance(key, dict) and key.get("kid") == kid:
                    return key
        return None

    def _jwks(self, fresh: bool) -> list[Any]:
        cache_key = "nirf-login:jwks:" + hashlib.sha256(self.issuer.encode()).hexdigest()
        keys = None if fresh else self.cache.get(cache_key)
        if keys is None:
            keys = self._get(self._discovery()["jwks_uri"]).get("keys")
            if not isinstance(keys, list):
                raise NirfLoginError("failed")
            self.cache.set(cache_key, keys, 3600)
        return keys

    def _discovery(self) -> dict[str, Any]:
        cache_key = "nirf-login:discovery:" + hashlib.sha256(self.issuer.encode()).hexdigest()
        document = self.cache.get(cache_key)
        if document is None:
            document = self._get(self.issuer + "/.well-known/openid-configuration")
            self.cache.set(cache_key, document, 3600)
        if document.get("issuer") != self.issuer:
            raise NirfLoginError("failed")
        for field in ("authorization_endpoint", "token_endpoint", "jwks_uri"):
            value = document.get(field)
            if not isinstance(value, str) or not value.startswith(self.issuer + "/"):
                raise NirfLoginError("failed")
        return document

    def _discovery_value(self, field: str, fallback: str) -> str:
        try:
            value = self._discovery().get(field)
        except NirfLoginError:
            value = None
        return value if isinstance(value, str) and value.startswith(self.issuer + "/") else self.issuer + fallback

    def _get(self, url: str) -> dict[str, Any]:
        try:
            response = self.http.get(url, headers={"Accept": "application/json"}, timeout=self.timeout, allow_redirects=False)
            data = response.json() if response.ok else None
        except (requests.RequestException, ValueError):
            raise NirfLoginError("failed") from None
        if not isinstance(data, dict):
            raise NirfLoginError("failed")
        return data

    def _notify(self, url: str, data: dict[str, str]) -> None:
        try:
            self.http.post(
                url,
                data=data,
                auth=(quote(self.client_id, safe=""), quote(self.client_secret, safe="")),
                headers={"Accept": "application/json"},
                timeout=min(self.timeout, 5),
                allow_redirects=False,
            )
        except requests.RequestException:
            pass


def _first(value: Any) -> Any:
    """Framework query objects may give lists (Django's QueryDict.getlist, parse_qs)."""
    if isinstance(value, (list, tuple)):
        return value[0] if value else None
    return value
