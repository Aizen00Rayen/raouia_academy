FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Runtime packages only: fonts for certificates. No compiler in the image
# (all Python dependencies ship as binary wheels).
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-dejavu-core \
    fonts-noto-core \
    libfribidi0 \
    && rm -rf /var/lib/apt/lists/*

# Unprivileged runtime user
RUN groupadd --system --gid 1000 app && useradd --system --uid 1000 --gid app --home /app --shell /usr/sbin/nologin app

# Every dependency is pinned and verified by hash (see requirements.in).
COPY requirements.txt /app/
RUN pip install --require-hashes -r requirements.txt

COPY --chown=app:app . /app/

RUN mkdir -p /app/staticfiles /app/media && chown -R app:app /app/staticfiles /app/media \
    && chmod +x /app/entrypoint.sh

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health/', timeout=4).status == 200 else 1)"

# The entrypoint starts as root only to fix ownership of pre-existing volumes,
# then drops to the unprivileged `app` user for everything else.
ENTRYPOINT ["/app/entrypoint.sh"]
