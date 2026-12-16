FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.6.14 /uv /usr/local/bin/uv

WORKDIR /app


ENV UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/app/venv \
    PYTHONUNBUFFERED=1 \
    PATH="/app/venv/bin:$PATH"

COPY pyproject.toml uv.lock ./

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev

COPY src ./src 
RUN mkdir -p resources 

EXPOSE 8000

CMD ["uvicorn", "src.api.routes:app", "--host", "0.0.0.0", "--port", "8000"]

