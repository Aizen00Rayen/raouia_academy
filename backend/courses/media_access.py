"""Access control and delivery for protected media (course videos, course PDFs, payment receipts).

Protected files are never addressed by their storage path. The API hands out
short-lived signed URLs bound to (user, resource). The stream/download views
verify the signature, re-check access in the database, then either:
  * production: return an `X-Accel-Redirect` so nginx streams the file from an
    `internal` location (correct Range support, no Python in the hot path), or
  * development: stream the file from Django with a validated Range parser.

This replaces the previous `?token=<7-day JWT>` scheme, which leaked a full
account credential into URLs, server logs, browser history and Referer headers.
"""
import mimetypes
import os
import re
from urllib.parse import quote

from django.conf import settings
from django.core import signing
from django.http import HttpResponse, StreamingHttpResponse

from .permissions import is_admin, owns_course

MEDIA_SIGNING_SALT = 'raouia-academy.protected-media.v1'
MEDIA_URL_MAX_AGE = getattr(settings, 'PROTECTED_MEDIA_URL_MAX_AGE', 6 * 60 * 60)

_RANGE_RE = re.compile(r'^bytes=(\d*)-(\d*)$', re.I)


# ── Signed URLs ──────────────────────────────────────────────────────────────

def make_media_token(user_id: int, kind: str, obj_id: int) -> str:
    return signing.dumps({'u': user_id, 'k': kind, 'o': obj_id}, salt=MEDIA_SIGNING_SALT, compress=True)


def read_media_token(token: str, kind: str, obj_id: int):
    """Return the user id bound to a valid token for this exact resource, else None."""
    if not token or len(token) > 512:
        return None
    try:
        data = signing.loads(token, salt=MEDIA_SIGNING_SALT, max_age=MEDIA_URL_MAX_AGE)
    except signing.BadSignature:  # includes SignatureExpired
        return None
    if data.get('k') != kind or data.get('o') != obj_id:
        return None
    return data.get('u')


def signed_media_url(request, path: str, user, kind: str, obj_id: int) -> str:
    """Root-relative on purpose: absolute URLs built behind the proxies get the
    wrong scheme/host (http:// on an https page = blocked mixed content)."""
    return f"{path}?st={make_media_token(user.id, kind, obj_id)}"


# ── Access rules ─────────────────────────────────────────────────────────────

def is_public_preview(video) -> bool:
    """The free preview lesson of a published course: open to every visitor.
    (A draft course's preview stays private until the course is published.)"""
    from .models import Training
    return bool(video.is_free_preview and video.course.status == Training.STATUS_APPROVED)


def can_access_video(user, video, allow_preview=True) -> bool:
    """allow_preview=False ignores the free-preview flag (used for progress and
    certificates, which require a real enrollment)."""
    from .models import Enrollment
    if allow_preview and is_public_preview(video):
        return True
    if not (user and user.is_authenticated and user.is_active and user.is_approved):
        return False
    if is_admin(user) or owns_course(user, video.course):
        return True
    if video.status != 'approved':
        return False
    return Enrollment.objects.filter(student=user, course_id=video.course_id, is_approved=True).exists()


def can_access_course_content(user, course) -> bool:
    """Enrolled (approved), course owner or admin. Used for course attachments."""
    from .models import Enrollment
    if not (user and user.is_authenticated and user.is_active and user.is_approved):
        return False
    if is_admin(user) or owns_course(user, course):
        return True
    return Enrollment.objects.filter(student=user, course=course, is_approved=True).exists()


def can_access_book(user, course) -> bool:
    """The course's PDF files (the "book"): offers book and coaching, owner, admin."""
    from .models import Enrollment
    from .offers import BOOK, COACHING
    if not (user and user.is_authenticated and user.is_active and user.is_approved):
        return False
    if is_admin(user) or owns_course(user, course):
        return True
    return Enrollment.objects.filter(student=user, course=course, is_approved=True, offer__in=(BOOK, COACHING)).exists()


def resolve_media_user(request, kind: str, obj_id: int):
    """User from the Authorization header, or from a valid signed `st` param."""
    if request.user and request.user.is_authenticated:
        return request.user
    from django.contrib.auth import get_user_model
    user_id = read_media_token(request.GET.get('st', ''), kind, obj_id)
    if user_id is None:
        return None
    return get_user_model().objects.filter(id=user_id, is_active=True).first()


# ── File delivery ────────────────────────────────────────────────────────────

def _file_iterator(path, offset=0, length=None, chunk_size=64 * 1024):
    with open(path, 'rb') as f:
        f.seek(offset)
        remaining = length
        while remaining is None or remaining > 0:
            data = f.read(chunk_size if remaining is None else min(chunk_size, remaining))
            if not data:
                break
            if remaining is not None:
                remaining -= len(data)
            yield data


def _hardening_headers(resp, content_type, disposition, filename):
    resp['Content-Type'] = content_type
    resp['Cache-Control'] = 'private, no-store, max-age=0'
    resp['X-Content-Type-Options'] = 'nosniff'
    resp['Cross-Origin-Resource-Policy'] = 'same-origin'
    resp['Referrer-Policy'] = 'no-referrer'
    safe_ascii = re.sub(r'[^A-Za-z0-9._-]', '_', filename)[:100] or 'file'
    resp['Content-Disposition'] = f"{disposition}; filename=\"{safe_ascii}\"; filename*=UTF-8''{quote(filename)}"
    return resp


def serve_protected_file(request, field_file, *, disposition='inline', filename=None, content_type=None):
    """Serve a FileField's file with access already verified by the caller."""
    path = field_file.path
    media_root = os.path.realpath(settings.MEDIA_ROOT)
    real = os.path.realpath(path)
    if not real.startswith(media_root + os.sep) or not os.path.isfile(real):
        return HttpResponse(status=404)

    filename = filename or os.path.basename(field_file.name)
    content_type = content_type or mimetypes.guess_type(real)[0] or 'application/octet-stream'

    if getattr(settings, 'USE_X_ACCEL_REDIRECT', False):
        rel = os.path.relpath(real, media_root).replace(os.sep, '/')
        resp = HttpResponse()
        resp['X-Accel-Redirect'] = settings.PROTECTED_MEDIA_INTERNAL_PREFIX + quote(rel)
        return _hardening_headers(resp, content_type, disposition, filename)

    size = os.path.getsize(real)
    range_header = request.META.get('HTTP_RANGE', '').strip()
    m = _RANGE_RE.match(range_header) if range_header else None
    if range_header and m and (m.group(1) or m.group(2)):
        start_s, end_s = m.groups()
        if start_s == '':  # suffix range: last N bytes
            length = min(int(end_s), size)
            start, end = size - length, size - 1
        else:
            start = int(start_s)
            end = min(int(end_s), size - 1) if end_s else size - 1
        if start >= size or start > end:
            resp = HttpResponse(status=416)
            resp['Content-Range'] = f'bytes */{size}'
            return resp
        length = end - start + 1
        resp = StreamingHttpResponse(_file_iterator(real, start, length), status=206)
        resp['Content-Range'] = f'bytes {start}-{end}/{size}'
    else:
        length = size
        resp = StreamingHttpResponse(_file_iterator(real))
    resp['Content-Length'] = str(length)
    resp['Accept-Ranges'] = 'bytes'
    return _hardening_headers(resp, content_type, disposition, filename)
