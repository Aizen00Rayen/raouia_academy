#!/bin/bash
set -euo pipefail

# Volumes created by older (root) images are owned by root: hand them to `app`.
if [ "$(id -u)" = "0" ]; then
  chown -R app:app /app/media /app/staticfiles
  export HOME=/app   # the unprivileged user's home (gunicorn writes its control socket there)
  exec setpriv --reuid=app --regid=app --init-groups "$0" "$@"
fi

echo "Applying database migrations..."
python manage.py migrate --noinput

echo "Creating cache table (rate limiting / lockouts)..."
python manage.py createcachetable

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Starting Gunicorn server..."
exec gunicorn raouia_academy.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers "${GUNICORN_WORKERS:-3}" \
  --timeout 120 \
  --graceful-timeout 30 \
  --max-requests 1000 \
  --max-requests-jitter 100 \
  --limit-request-line 8190 \
  --access-logfile - \
  --error-logfile -
