import hashlib
import hmac
import os
import secrets
import time
from typing import Any, Dict, Optional

import jwt
from dotenv import load_dotenv

load_dotenv()

SESSION_COOKIE_NAME = "gpc_session"
SESSION_TTL_SECONDS = 7 * 24 * 3600  # 7 days
_EPHEMERAL_SECRET = secrets.token_hex(32)


def _get_auth_secret():
    secret = os.getenv("AUTH_SECRET", "").strip()
    return secret or _EPHEMERAL_SECRET

def hash_password(password):
    """Hash a password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return f"{salt.hex()}:{derived.hex()}"


def verify_password(password, stored_hash):
    """Verify a plaintext password against a stored salt:hash string."""
    try:
        salt_hex, hash_hex = stored_hash.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except ValueError:
        return False

    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return hmac.compare_digest(derived, expected)


def create_access_token(user):
    """Create a signed HS256 JWT for the authenticated user."""
    now = int(time.time())
    payload = {
        "sub": str(user["id"]),
        "email": user["email"],
        "tier": user.get("tier", "signed-in"),
        "iat": now,
        "exp": now + SESSION_TTL_SECONDS,
    }
    return jwt.encode(payload, _get_auth_secret(), algorithm="HS256")


def decode_access_token(token):
    """Verify and decode an HS256 JWT; returns None on missing, expired, or invalid tokens."""
    if not token:
        return None
    try:
        payload = jwt.decode(token, _get_auth_secret(), algorithms=["HS256"])
        return {
            "id": payload["sub"],
            "email": payload["email"],
            "tier": payload.get("tier", "signed-in"),
        }
    except jwt.PyJWTError:
        return None