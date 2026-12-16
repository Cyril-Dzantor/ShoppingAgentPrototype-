# Ghana Price Compare

Shopping assistant that searches live product listings and compares prices in Ghanaian Cedi (`GH₵`) across **Jumia Ghana**, **Jiji Ghana**, and **Amazon**.

Built with **FastAPI**, **LangChain**, **DeepSeek** (`deepseek-chat`), **Serper Google Search**, and **Next.js**.

---

## Features

- **Parallel Multi-Store Search:** Fetches Jiji Ghana, Jumia Ghana, and Amazon concurrently with `httpx` and `asyncio.gather`, keeping search latency around ~1.8–2.0 seconds.
- **Direct Jiji Ghana Integration:** Queries Jiji Ghana's listing API for `GH₵` prices, seller locations (e.g. Spintex, Madina, Kumasi), condition tags, and product images.
- **Jumia Ghana & Amazon via Serper:** Extracts product titles, `GH₵`/`$` prices, and thumbnails from localized Google Search (`gl: gh`).
- **Accessory & Price Anomaly Filtering:** Excludes accessory listings (cases, screen protectors, cables, controllers) when searching for phones, consoles, or laptops, and flags listings priced more than 60% below the category median.
- **Sliding-Window Rate Limiter:** Protects DeepSeek and Serper quotas with layered IP, chat, and live-search limits (`src/services/rate_limiter.py`). Cached queries skip live-search quota checks.
- **12-Hour SQLite Cache:** Stores search results in `resources/search_cache.db` to avoid duplicate API calls.
- **Next.js Interface:** Includes live product cards, client-side store/condition/price filters, side-by-side comparison (`/compare`), search history (`/history`), and usage tracking (`/settings`).

---

## Project Structure

```text
ShoppingAgentPrototype/
├── frontend/                  # Next.js 16 + React 19 UI
│   ├── app/                   # Pages (/, /compare, /history, /settings, /login, /signup)
│   ├── components/            # ProductCard, ChatFeed, Sidebar, Header, Composer
│   ├── lib/                   # Types, localStorage state, constants
│   ├── next.config.mjs        # Dev /api/* rewrites to FastAPI
│   └── Dockerfile             # Frontend container build
├── src/
│   ├── api/
│   │   ├── routes.py          # FastAPI endpoints (/health, /api/chat, /api/usage)
│   │   └── schemas.py         # Pydantic request models
│   ├── agent/
│   │   ├── llm.py             # DeepSeek LangChain agent
│   │   └── tools.py           # search_live_products tool
│   └── services/
│       ├── search.py          # Async search, SQLite cache, accessory & anomaly filters
│       └── rate_limiter.py    # Thread-safe sliding-window rate limiter
├── resources/
│   └── search_cache.db        # Auto-generated SQLite search cache
├── Dockerfile                 # Backend container build
├── compose.yaml               # Runs backend (:8000) and frontend (:3000)
├── pyproject.toml             # Python dependencies
└── updates.md                 # Feature log and roadmap
```

---

## Getting Started

### Prerequisites

- Python 3.12+ (and [uv](https://github.com/astral-sh/uv) if using `uv sync`)
- Node.js 20+
- A **DeepSeek API Key**
- A **Serper API Key** ([serper.dev](https://serper.dev/))

### 1. Backend Setup

```bash
# Using uv with venv
UV_PROJECT_ENVIRONMENT=venv uv sync

# Or using standard venv + pip
python3 -m venv venv
source venv/bin/activate
pip install .
```

### 2. Environment Variables

Copy `.env.example` to `.env` and add your keys:

```bash
cp .env.example .env
```

```env
DEEPSEEK_API_KEY=sk-your_deepseek_key_here
DEEPSEEK_MODEL=deepseek-chat
SERPER_API_KEY=your_serper_key_here
```

If running behind Nginx in production, set `TRUSTED_PROXIES` (defaults to `127.0.0.1,::1`) so FastAPI only reads `X-Real-IP` / `X-Forwarded-For` from trusted proxy hosts.

### 3. Frontend Setup

```bash
cd frontend
npm install
```

### 4. Run Locally

Start the FastAPI backend in one terminal:

```bash
./venv/bin/uvicorn src.api.routes:app --reload --port 8000
```

Start the Next.js frontend in a second terminal:

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000`. In development, `frontend/next.config.mjs` forwards `/api/*` requests to `http://127.0.0.1:8000`.

---

## Running with Docker

```bash
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`

---

## Roadmap

See [updates.md](updates.md) for completed work and upcoming items (affiliate/WhatsApp links, auth, telemetry).
