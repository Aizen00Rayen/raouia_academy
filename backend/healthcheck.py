"""Container health check: exit 0 when the API answers /api/health/ with 200."""
import sys
import urllib.request

try:
    ok = urllib.request.urlopen("http://127.0.0.1:8000/api/health/", timeout=4).status == 200
except Exception:
    ok = False
sys.exit(0 if ok else 1)
