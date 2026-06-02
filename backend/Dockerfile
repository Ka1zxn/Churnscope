FROM ghcr.io/astral-sh/uv:0.13.6 AS uv
FROM python:3.12-slim
COPY --from=uv /uv /bin/uv
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV UV_NO_CACHE=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
COPY pyproject.toml uv.lock ./
COPY src src
RUN uv sync --locked --no-dev --no-editable --no-python-downloads
COPY backend backend
COPY data/samples data/samples
USER 10001
EXPOSE 8001
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s CMD ["/app/.venv/bin/python","-c","import urllib.request as u;u.urlopen('http://127.0.0.1:8001/ready',timeout=4)"]
CMD ["/app/.venv/bin/python","-m","uvicorn","backend.app.main:app","--host","0.0.0.0","--port","8001","--no-access-log"]
