import asyncio
from functools import lru_cache

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from src.api.schemas import ChatRequest
from src.agent.llm import build_agent, chat
from src.services.rate_limiter import RateLimiter
from src.services.search import is_query_cached

import os 

app = FastAPI(title="Ghana Price Compare API")

# Layered rate limiters (matching QuotaUsage limits in frontend/lib/types.ts)
ip_guard = RateLimiter(max_requests=30, window_size=60)
chat_limiter = RateLimiter(max_requests=10, window_size=60)
live_search_limiter = RateLimiter(max_requests=5, window_size=60)



@lru_cache(maxsize=1)
def get_agent():
    return build_agent()


TRUSTED_PROXIES = {
    p.strip()
    for p in os.getenv("TRUSTED_PROXIES", "127.0.0.1,::1").split(",")
    if p.strip()
}


def _get_client_identity(request: Request):
    peer_ip = request.client.host if request.client else "unknown"

    if peer_ip in TRUSTED_PROXIES:
        real_ip = request.headers.get("x-real-ip", "").strip()
        forwarded = request.headers.get("x-forwarded-for", "")
        ip = real_ip or (forwarded.split(",")[-1].strip() if forwarded else peer_ip)
    else:
        ip = peer_ip

    user_id = request.headers.get("x-user-id", "").strip()
    user_key = f"user:{user_id}" if user_id else f"ip:{ip}"
    return ip, user_key

@app.get("/health")
def health():
    return {"status":"ok"}

@app.get("/api/usage")
def get_usage(request: Request):
    _, user_key = _get_client_identity(request)
    return {
        "chatRequests": chat_limiter.get_usage(user_key),
        "liveSearches": live_search_limiter.get_usage(user_key),
    }

@app.post("/api/chat")
async def post_chat(body: ChatRequest, request: Request):
    effective_query = (body.disambiguationPick or body.query).strip()
    if not effective_query:
        return JSONResponse(status_code=400, content={"detail": "Query is required."})
    ip, user_key = _get_client_identity(request)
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
    # Layer 2: Per-user / guest chat quota
    if not chat_limiter.is_allowed(user_key):
        return JSONResponse(
            status_code=429,
            content={
                "detail": "Chat rate limit reached.",
                "retry_after": chat_limiter.retry_after(user_key),
                "scope": "user",
            },
        )
    # Layer 3: Live search quota (skip if cached!)
    cached = is_query_cached(effective_query)
    if not cached and not body.disambiguationPick:
        if not live_search_limiter.is_allowed(user_key):
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Live search limit reached.",
                    "retry_after": live_search_limiter.retry_after(user_key),
                    "scope": "user",
                },
            )
    messages = [*body.history, {"role": "user", "content": effective_query}]
    # Run synchronous LangChain agent in a worker thread so the FastAPI event loop stays free
    result = await asyncio.to_thread(chat, get_agent(), messages, body.includeAmazon)
    return result 