FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH"

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.9.7 /uv /usr/local/bin/uv

WORKDIR /app

COPY pyproject.toml uv.lock alembic.ini README.md ./
COPY migrations ./migrations
COPY src ./src

RUN uv sync --locked --no-dev

EXPOSE 8000

CMD ["python", "-m", "qh_studio.app"]
