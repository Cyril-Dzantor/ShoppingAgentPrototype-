# Ghana Price Compare

A shopping assistant for comparing live product prices in Ghana (`GH₵`) across local stores (Jumia, Jiji, Melcom, Telefonika, CompuGhana, Franko Trading, Electroland, Ishtari, Shopbeta) and optionally Amazon.

Backend runs on FastAPI, LangChain, DeepSeek (`deepseek-chat`), and Serper. Frontend is Next.js.

## How it works

- Searches are routed by product category so electronics queries don't hit grocery stores and vice versa.
- Results are fetched in parallel with `httpx` and `asyncio`, then cached in SQLite (`resources/search_cache.db`) for 12 hours.
- When searching for phones, laptops, or consoles, accessories and standalone games are filtered out, and listings priced more than 60% below the median get a price alert.
- Requests go through a sliding-window rate limiter (`src/services/rate_limiter.py`) with separate IP, chat, and live-search limits. Cached queries don't count against live-search quota.

## Architecture

```mermaid
flowchart LR
    Client["Client"] --> Proxy["Nginx / Next.js Proxy"]
    Proxy -->|"/*"| UI["Next.js UI (:3000)"]
    Proxy -->|"/api/*"| API["FastAPI (:8000)"]
    API --> Limiter["Rate Limiter"]
    Limiter --> Agent["DeepSeek Agent"]
    Agent --> Cache["SQLite Cache"]
    Agent --> Search["Search Service"]
    Search --> Jiji["Jiji API"]
    Search --> Serper["Serper + Store Pages"]
```

## Project layout

```text
frontend/                  Next.js UI (/, /compare, /history, /settings)
src/
  api/
    routes.py              FastAPI endpoints (/health, /api/chat, /api/usage)
    schemas.py             Request models
  agent/
    llm.py                 DeepSeek agent setup
    tools.py               search_live_products tool
  services/
    search.py              Category routing, Serper + Jiji search, caching, filters
    rate_limiter.py        Sliding-window rate limiter
resources/
  search_cache.db          Local SQLite cache (auto-created)
compose.yaml               Runs backend (:8000) and frontend (:3000)
```

## Local setup

You'll need Python 3.12+, Node.js 20+, a DeepSeek API key, and a Serper API key.

1. Set up the Python environment:

```bash
UV_PROJECT_ENVIRONMENT=venv uv sync
# or: python3 -m venv venv && source venv/bin/activate && pip install .
```

2. Add your keys to `.env`:

```bash
cp .env.example .env
```

```env
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_MODEL=deepseek-chat
SERPER_API_KEY=...
```

If you're deploying behind Nginx, set `TRUSTED_PROXIES` (defaults to `127.0.0.1,::1`) so FastAPI only reads forwarded IP headers from your proxy.

3. Install frontend packages:

```bash
cd frontend
npm install
```

4. Run both servers:

```bash
# Terminal 1 (backend)
./venv/bin/uvicorn src.api.routes:app --reload --port 8000

# Terminal 2 (frontend)
cd frontend && npm run dev
```

Open `http://localhost:3000`. In dev, `frontend/next.config.mjs` forwards `/api/*` to `http://127.0.0.1:8000`.

## Docker

```bash
docker compose up --build
```

Frontend runs on `http://localhost:3000` and the API on `http://localhost:8000`.

