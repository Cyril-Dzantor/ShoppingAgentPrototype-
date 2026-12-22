import asyncio
from functools import lru_cache
import os
from typing import Any, Dict, Optional

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from src.api.schemas import AuthRequest, ChatRequest
from src.agent.llm import build_agent, chat
from src.services.auth import (
    DuplicateEmailError,
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    authenticate_user,
    create_access_token,
    create_user,
    decode_access_token,
)
from src.services.rate_limiter import RateLimiter
from src.services.search import is_query_cached

app = FastAPI(title="Ghana Price Compare API")

# Layered rate limiters: guests get stricter IP-based limits, signed-in users get higher limits
ip_guard = RateLimiter(max_requests=30, window_size=60)
guest_chat_limiter = RateLimiter(max_requests=10, window_size=60)
guest_search_limiter = RateLimiter(max_requests=3, window_size=60)
user_chat_limiter = RateLimiter(max_requests=20, window_size=60)
user_search_limiter = RateLimiter(max_requests=8, window_size=60)

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"


@lru_cache(maxsize=1)
def get_agent():
    return build_agent()


TRUSTED_PROXIES = {
    p.strip()
    for p in os.getenv("TRUSTED_PROXIES", "127.0.0.1,::1").split(",")
    if p.strip()
}


def _get_client_ip(request: Request) -> str:
    peer_ip = request.client.host if request.client else "unknown"
    if peer_ip in TRUSTED_PROXIES:
        real_ip = request.headers.get("x-real-ip", "").strip()
        forwarded = request.headers.get("x-forwarded-for", "")
        return real_ip or (forwarded.split(",")[-1].strip() if forwarded else peer_ip)
    return peer_ip


def _get_client_identity(request: Request) -> tuple[str, str, Optional[Dict[str, Any]]]:
    ip = _get_client_ip(request)
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user = decode_access_token(token)
    if user:
        return ip, f"user:{user['id']}", user
    return ip, f"ip:{ip}", None


def _get_limiters_for_user(user: Optional[Dict[str, Any]]) -> tuple[RateLimiter, RateLimiter]:
    if user:
        return user_chat_limiter, user_search_limiter
    return guest_chat_limiter, guest_search_limiter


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


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/signup")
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


@app.post("/api/auth/login")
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


@app.post("/api/auth/logout")
def logout():
    resp = JSONResponse(status_code=200, content={"ok": True})
    resp.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return resp


@app.get("/api/auth/me")
def me(request: Request):
    _, _, user = _get_client_identity(request)
    if user:
        return {"email": user["email"], "tier": user["tier"]}
    return {"email": "Guest", "tier": "guest"}


@app.get("/api/usage")
def get_usage(request: Request):
    _, identity_key, user = _get_client_identity(request)
    chat_limiter, search_limiter = _get_limiters_for_user(user)
    return {
        "chatRequests": chat_limiter.get_usage(identity_key),
        "liveSearches": search_limiter.get_usage(identity_key),
    }


@app.post("/api/chat")
async def post_chat(body: ChatRequest, request: Request):
    effective_query = (body.disambiguationPick or body.query).strip()
    if not effective_query:
        return JSONResponse(status_code=400, content={"detail": "Query is required."})

    ip, identity_key, user = _get_client_identity(request)
    chat_limiter, search_limiter = _get_limiters_for_user(user)

    # Layer 1: Global IP guard
    if not ip_guard.is_allowed(f"ip:{ip}"):
        return JSONResponse(
            status_code=429,
            content={
                "detail": "Too many requests from this network.",
                "retry_after": ip_guard.retry_after(f"ip:{ip}"),
                "scope": "ip",
            },
        )

    # Layer 2: Tiered chat quota
    if not chat_limiter.is_allowed(identity_key):
        return JSONResponse(
            status_code=429,
            content={
                "detail": "Chat rate limit reached.",
                "retry_after": chat_limiter.retry_after(identity_key),
                "scope": "user",
            },
        )

    # Layer 3: Tiered live search quota (skip if cached!)
    cached = is_query_cached(effective_query)
    if not cached and not body.disambiguationPick:
        if not search_limiter.is_allowed(identity_key):
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Live search limit reached.",
                    "retry_after": search_limiter.retry_after(identity_key),
                    "scope": "user",
                },
            )

    messages = [*body.history, {"role": "user", "content": effective_query}]
    result = await asyncio.to_thread(chat, get_agent(), messages, body.includeAmazon)
    return result
