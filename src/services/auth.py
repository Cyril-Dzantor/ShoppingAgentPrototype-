"""User account creation and credential verification."""

import re
import sqlite3
import time
from typing import Any, Dict, Optional

from src.db.database import get_connection, init_db
from src.utils.security import hash_password, verify_password


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _is_valid_email(email: str) -> bool:
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email))


class DuplicateEmailError(Exception):
    """Raised when attempting to register an email that already exists."""


def create_user(email: str, password: str) -> Dict[str, Any]:
    """Validate and create a new user account."""
    clean_email = _normalize_email(email)
    if not _is_valid_email(clean_email):
        raise ValueError("Enter a valid email address.")
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters.")

    init_db()
    pw_hash = hash_password(password)
    now = time.time()

    try:
        with get_connection() as conn:
            cursor = conn.execute(
                "INSERT INTO users (email, password_hash, tier, created_at) VALUES (?, ?, ?, ?)",
                (clean_email, pw_hash, "signed-in", now),
            )
            user_id = cursor.lastrowid
    except sqlite3.IntegrityError as exc:
        raise DuplicateEmailError("An account with this email already exists.") from exc

    return {"id": user_id, "email": clean_email, "tier": "signed-in"}


def authenticate_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    """Verify credentials and return the user dict, or None if invalid."""
    clean_email = _normalize_email(email)
    if not clean_email or not password:
        return None

    init_db()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, email, password_hash, tier FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()

    if not row:
        return None

    user_id, db_email, pw_hash, tier = row
    if not verify_password(password, pw_hash):
        return None

    return {"id": user_id, "email": db_email, "tier": tier}
