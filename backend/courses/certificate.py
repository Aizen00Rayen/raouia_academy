"""Renders the Raouia Academy participation certificate (PDF, A4 landscape).

Everything is drawn here, so nothing instance-specific is baked into an image:
porcelain page, bordeaux and gold frame, RA monogram, Arabic and French titles
(one script per line), the student's name, the course, its length, the date
and the instructor. Raouia's stamp is added in the middle when
`certificate_assets/stamp.png` exists (a transparent PNG supplied by her).

Fonts come from the `fonts-noto-core` package installed in the backend image.
Arabic is shaped with libraqm when Pillow has it (needs `libfribidi0` in the
image); otherwise arabic_reshaper + python-bidi are used as a fallback.
"""
import os
from io import BytesIO

import arabic_reshaper
from bidi.algorithm import get_display
from django.conf import settings
from PIL import Image, ImageDraw, ImageFont, features

ASSETS_DIR = os.path.join(os.path.dirname(__file__), 'certificate_assets')
MARK_PATH = os.path.join(ASSETS_DIR, 'raouia-mark.png')
STAMP_PATH = os.path.join(ASSETS_DIR, 'stamp.png')

NOTO = "/usr/share/fonts/truetype/noto"
FONTS = {
    "latin": f"{NOTO}/NotoSerif-Regular.ttf",
    "latin_bold": f"{NOTO}/NotoSerif-Bold.ttf",
    "latin_display": f"{NOTO}/NotoSerifDisplay-Regular.ttf",
    "latin_italic": f"{NOTO}/NotoSerifDisplay-Italic.ttf",
    "arabic": f"{NOTO}/NotoNaskhArabic-Regular.ttf",
    "arabic_bold": f"{NOTO}/NotoNaskhArabic-Bold.ttf",
    "arabic_display": f"{NOTO}/NotoKufiArabic-Bold.ttf",
}

# Brand palette (same values as the website tokens).
INK = (20, 16, 18)
BORDEAUX = (90, 26, 43)
ROSE = (180, 120, 108)
GOLD = (201, 164, 106)
PORCELAIN = (247, 241, 238)
MUTED = (110, 96, 100)

W, H = 2339, 1654  # A4 landscape at 200 dpi
CX = W // 2

RAQM = features.check('raqm')


def _is_arabic(text):
    return any('؀' <= ch <= 'ۿ' for ch in (text or ""))


def _prepared(text):
    """Text as it must be handed to Pillow for the active layout engine."""
    if RAQM or not _is_arabic(text):
        return text
    return get_display(arabic_reshaper.reshape(text))


def _direction(text):
    return "rtl" if (RAQM and _is_arabic(text)) else None


def _font(text, size, style="regular"):
    """style: regular | bold | display | italic. Arabic text picks an Arabic face."""
    if _is_arabic(text):
        key = {"bold": "arabic_bold", "display": "arabic_display"}.get(style, "arabic")
    else:
        key = {"bold": "latin_bold", "display": "latin_display", "italic": "latin_italic"}.get(style, "latin")
    engine = ImageFont.Layout.RAQM if RAQM else ImageFont.Layout.BASIC
    return ImageFont.truetype(FONTS[key], size, layout_engine=engine)


def _measure(draw, text, font):
    box = draw.textbbox((0, 0), _prepared(text), font=font, direction=_direction(text))
    return box[2] - box[0], box


def _fit(draw, text, size, style, max_width, min_size=24):
    """Largest font size (<= size) at which the text fits on one line."""
    while size > min_size:
        f = _font(text, size, style)
        if _measure(draw, text, f)[0] <= max_width:
            return f
        size -= 2
    return _font(text, min_size, style)


def _center(draw, y, text, size, color, style="regular", max_width=W - 600, cx=CX):
    """Draw one line of a single script, horizontally centred on cx, top at y."""
    if not text:
        return
    f = _fit(draw, text, size, style, max_width)
    width, box = _measure(draw, text, f)
    draw.text((cx - width / 2 - box[0], y - box[1]), _prepared(text), font=f, fill=color,
              direction=_direction(text))


def _frame(draw):
    m = 70
    draw.rectangle([m, m, W - m, H - m], outline=BORDEAUX, width=6)
    g = m + 26
    draw.rectangle([g, g, W - g, H - g], outline=GOLD, width=2)
    s = 18  # small gold corner squares, like the gilded edges of the guide cover
    for x, y in ((g, g), (W - g, g), (g, H - g), (W - g, H - g)):
        draw.rectangle([x - s, y - s, x + s, y + s], fill=GOLD)


def _paste_mark(im, size, y, color, opacity=1.0):
    if not os.path.exists(MARK_PATH):
        return
    mark = Image.open(MARK_PATH).convert("RGBA")
    mark.thumbnail((size, size), Image.LANCZOS)
    alpha = mark.split()[3]
    if opacity < 1:
        alpha = alpha.point(lambda a: int(a * opacity))
    tinted = Image.new("RGBA", mark.size, color + (255,))
    tinted.putalpha(alpha)
    im.paste(tinted, (CX - mark.width // 2, y), tinted)


def format_hours(total_seconds):
    """'7 h' / '6 h 50' / '45 min' from a number of seconds."""
    minutes = round(total_seconds / 60)
    if minutes < 60:
        return f"{minutes} min"
    h, m = divmod(minutes, 60)
    return f"{h} h {m:02d}" if m else f"{h} h"


def generate_certificate_pdf(student_name, course_title, date_str, teacher_name, duration_label=""):
    """Returns a BytesIO buffer containing the rendered certificate as a PDF."""
    brand = getattr(settings, 'BRAND_NAME', 'Raouia Academy')
    im = Image.new("RGB", (W, H), PORCELAIN)
    draw = ImageDraw.Draw(im)
    _frame(draw)

    # Large faint monogram behind the name: decoration that also marks copies.
    _paste_mark(im, 760, 470, ROSE, opacity=0.08)

    _paste_mark(im, 120, 175, BORDEAUX)
    _center(draw, 318, brand, 34, MUTED, "display")

    _center(draw, 395, "شهادة مشاركة", 88, BORDEAUX, "display")
    _center(draw, 545, "Certificat de participation", 56, INK, "italic")

    _center(draw, 650, "تشهد أكاديمية راوية أنّ", 34, MUTED)
    _center(draw, 712, f"{brand} certifie que", 28, MUTED, "italic")
    _center(draw, 775, student_name, 90, INK, "bold", max_width=W - 700)
    draw.line([(CX - 420, 912), (CX + 420, 912)], fill=GOLD, width=3)

    _center(draw, 940, "أتمّت بنجاح الدورة", 34, MUTED)
    _center(draw, 1000, "a suivi avec succès la formation", 28, MUTED, "italic")
    _center(draw, 1055, course_title, 52, BORDEAUX, "bold", max_width=W - 600)
    if duration_label:
        _center(draw, 1160, f"Durée de la formation : {duration_label}", 30, MUTED)

    # Bottom row: date on one side, instructor on the other, stamp in the middle.
    row_y = 1300
    for x, ar_label, fr_label, value in (
        (560, "التاريخ", "Date", date_str),
        (W - 560, "المدرّبة", "La formatrice", teacher_name),
    ):
        _center(draw, row_y - 50, ar_label, 30, MUTED, cx=x, max_width=700)
        _center(draw, row_y, fr_label, 26, MUTED, "italic", cx=x, max_width=700)
        _center(draw, row_y + 55, value, 40, INK, "bold", cx=x, max_width=700)
        draw.line([(x - 220, row_y + 140), (x + 220, row_y + 140)], fill=GOLD, width=2)

    if os.path.exists(STAMP_PATH):
        stamp = Image.open(STAMP_PATH).convert("RGBA")
        stamp.thumbnail((300, 300), Image.LANCZOS)
        im.paste(stamp, (CX - stamp.width // 2, row_y - 60), stamp)

    buffer = BytesIO()
    im.save(buffer, format="PDF", resolution=200.0)
    buffer.seek(0)
    return buffer
