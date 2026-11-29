"""Just enough JWT for NIRF's tokens: RS256 signatures checked against NIRF's published keys."""

from __future__ import annotations

import base64
import json
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicNumbers

from .errors import NirfLoginError


def b64url_decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def b64url_encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def parse(token: str) -> tuple[dict[str, Any], dict[str, Any], bytes, bytes]:
    """Returns the header, the claims, the signed part and the signature."""
    parts = token.split(".") if isinstance(token, str) else []
    if len(parts) != 3:
        raise NirfLoginError("failed")
    try:
        header = json.loads(b64url_decode(parts[0]))
        claims = json.loads(b64url_decode(parts[1]))
        signature = b64url_decode(parts[2])
    except (ValueError, TypeError):
        raise NirfLoginError("failed") from None
    if not isinstance(header, dict) or not isinstance(claims, dict):
        raise NirfLoginError("failed")
    return header, claims, f"{parts[0]}.{parts[1]}".encode("ascii"), signature


def verify_rs256(signed: bytes, signature: bytes, jwk: dict[str, Any]) -> bool:
    if jwk.get("kty") != "RSA" or not isinstance(jwk.get("n"), str) or not isinstance(jwk.get("e"), str):
        return False
    try:
        key = RSAPublicNumbers(
            int.from_bytes(b64url_decode(jwk["e"]), "big"),
            int.from_bytes(b64url_decode(jwk["n"]), "big"),
        ).public_key()
        if key.key_size < 2048:
            return False
        key.verify(signature, signed, padding.PKCS1v15(), hashes.SHA256())
        return True
    except (InvalidSignature, ValueError):
        return False
