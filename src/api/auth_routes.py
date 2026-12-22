"""Authentication endpoints (/api/auth/signup, /login, /logout, /me)."""

import os
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from src.api.schemas import AuthRequest
from src.services.auth import DuplicateEmailError, authenticate_user, create_user
from src.utils.security import (
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    create_access_token,
    decode_access_token,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"


def _attach_session_cookie(response: JSONResponse, token: str) -> JSONResponse:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )
    return response


@router.post("/signup")
def signup(body: AuthRequest):
    try:
        user = create_user(body.email, body.password)
    except DuplicateEmailError as exc:
        return JSONResponse(status_code=409, content={"detail": str(exc)})
    except ValueError as exc:
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    token = create_access_token(user)
    resp = JSONResponse(
        status_code=201,
        content={"email": user["email"], "tier": user["tier"]},
    )
    return _attach_session_cookie(resp, token)


@router.post("/login")
def login(body: AuthRequest):
    user = authenticate_user(body.email, body.password)
    if not user:
        return JSONResponse(
            status_code=401,
            content={"detail": "Invalid email or password."},
        )

    token = create_access_token(user)
    resp = JSONResponse(
        status_code=200,
        content={"email": user["email"], "tier": user["tier"]},
    )
    return _attach_session_cookie(resp, token)


@router.post("/logout")
def logout():
    resp = JSONResponse(status_code=200, content={"ok": True})
    resp.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return resp


@router.get("/me")
def me(request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user = decode_access_token(token)
    if user:
        return {"email": user["email"], "tier": user["tier"]}
    return {"email": "Guest", "tier": "guest"}
