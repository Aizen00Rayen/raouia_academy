"""Validation and sanitisation of user uploads.

Every upload is checked on three things the client can't fake together:
the extension (allowlist), the file's real content (magic bytes / image
decoder) and its size. Stored files get a random name, so user-chosen names
never reach the filesystem or the URL.

Images are decoded and re-encoded with Pillow: this strips EXIF (GPS
location, device info) and any polyglot payload appended to the image.
SVG/HTML and other script-capable formats are never accepted.
"""
import io
import os
import uuid

from django.core.files.base import ContentFile
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

MB = 1024 * 1024

IMAGE_MAX_BYTES = 5 * MB
IMAGE_MAX_SIDE = 2560
VIDEO_MAX_BYTES = 600 * MB      # keep in sync with nginx client_max_body_size
PDF_MAX_BYTES = 100 * MB

# Refuse decompression bombs outright instead of only warning.
Image.MAX_IMAGE_PIXELS = 40_000_000

_IMAGE_FORMATS = {'JPEG': 'jpg', 'PNG': 'png', 'WEBP': 'webp'}
_VIDEO_EXTS = {'mp4', 'm4v', 'mov', 'webm'}


def _ext(name):
    return os.path.splitext(name or '')[1].lower().lstrip('.')


def _head(f, n=16):
    f.seek(0)
    data = f.read(n)
    f.seek(0)
    return data


def _random_name(ext):
    return f"{uuid.uuid4().hex}.{ext}"


def validate_image(f, max_bytes=IMAGE_MAX_BYTES):
    """Return a sanitised ContentFile (re-encoded, EXIF-free, random name)."""
    if f is None:
        return f
    if f.size > max_bytes:
        raise serializers.ValidationError(f"Image trop lourde (max {max_bytes // MB} Mo).")
    try:
        f.seek(0)
        with Image.open(f) as probe:
            probe.verify()
        f.seek(0)
        img = Image.open(f)
        fmt = img.format
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError, ValueError):
        raise serializers.ValidationError("Image invalide ou corrompue (JPEG, PNG ou WebP uniquement).")
    if fmt not in _IMAGE_FORMATS:
        raise serializers.ValidationError("Format d'image non autorisé (JPEG, PNG ou WebP uniquement).")

    if max(img.size) > IMAGE_MAX_SIDE:
        img.thumbnail((IMAGE_MAX_SIDE, IMAGE_MAX_SIDE))

    out = io.BytesIO()
    if fmt == 'JPEG':
        if img.mode not in ('RGB', 'L'):
            img = img.convert('RGB')
        img.save(out, 'JPEG', quality=88, optimize=True)  # no exif= → metadata dropped
    elif fmt == 'PNG':
        img.save(out, 'PNG', optimize=True)
    else:
        img.save(out, 'WEBP', quality=88)
    return ContentFile(out.getvalue(), name=_random_name(_IMAGE_FORMATS[fmt]))


def _is_video(head):
    # ISO-BMFF (mp4/m4v/mov): 'ftyp' box at offset 4. WebM/Matroska: EBML magic.
    return head[4:8] == b'ftyp' or head[:4] == b'\x1a\x45\xdf\xa3'


def validate_video(f):
    if f is None:
        return f
    ext = _ext(f.name)
    if ext not in _VIDEO_EXTS:
        raise serializers.ValidationError("Format vidéo non autorisé (MP4, MOV, M4V ou WebM).")
    if f.size > VIDEO_MAX_BYTES:
        raise serializers.ValidationError(f"Vidéo trop lourde (max {VIDEO_MAX_BYTES // MB} Mo).")
    if not _is_video(_head(f)):
        raise serializers.ValidationError("Le fichier n'est pas une vidéo valide.")
    f.name = _random_name(ext)
    return f


RECEIPT_MAX_BYTES = 8 * MB


def validate_receipt(f):
    """A payment receipt: a photo (JPEG/PNG/WebP, re-encoded without metadata)
    or a PDF. Returns the sanitised file."""
    if f is None:
        raise serializers.ValidationError("Le reçu est obligatoire.")
    if f.size > RECEIPT_MAX_BYTES:
        raise serializers.ValidationError(f"Fichier trop lourd (max {RECEIPT_MAX_BYTES // MB} Mo).")
    if _ext(f.name) == 'pdf' or _head(f, 1024).lstrip().startswith(b'%PDF-'):
        return validate_pdf(f)
    return validate_image(f, max_bytes=RECEIPT_MAX_BYTES)


def validate_pdf(f):
    if f is None:
        return f
    if _ext(f.name) != 'pdf':
        raise serializers.ValidationError("Seuls les fichiers PDF sont acceptés.")
    if f.size > PDF_MAX_BYTES:
        raise serializers.ValidationError(f"PDF trop lourd (max {PDF_MAX_BYTES // MB} Mo).")
    if not _head(f, 1024).lstrip().startswith(b'%PDF-'):
        raise serializers.ValidationError("Le fichier n'est pas un PDF valide.")
    f.name = _random_name('pdf')
    return f
