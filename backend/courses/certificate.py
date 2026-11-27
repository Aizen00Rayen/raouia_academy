"""Renders the branded PDF certificate students download after finishing a course.

Draws dynamic text (name, course title, description, date, duration, teacher)
onto the official "The Bequer" certificate template image, patching out the
areas that contain instance-specific content in the source template.
"""
import os
import re
from io import BytesIO

import arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont

ASSETS_DIR = os.path.join(os.path.dirname(__file__), 'certificate_assets')
TEMPLATE_PATH = os.path.join(ASSETS_DIR, 'template.png')
STAMP_PATH = os.path.join(ASSETS_DIR, 'stamp.png')

LATIN_FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
LATIN_FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
ARABIC_FONT = "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf"
ARABIC_FONT_BOLD = "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf"

NAVY = (26, 51, 92)
GREY = (110, 110, 110)
BG = (250, 250, 250)

ARABIC_RE = re.compile(r'[؀-ۿ]')


def _is_arabic(text):
    return bool(ARABIC_RE.search(text))


def _shaped(text):
    if _is_arabic(text):
        return get_display(arabic_reshaper.reshape(text))
    return text


def _font_for(text, size, bold=False):
    if _is_arabic(text):
        path = ARABIC_FONT_BOLD if bold else ARABIC_FONT
    else:
        path = LATIN_FONT_BOLD if bold else LATIN_FONT
    return ImageFont.truetype(path, size)


def _draw_centered(draw, cx, cy, text, size, color, bold=False):
    if not text:
        return
    f = _font_for(text, size, bold)
    t = _shaped(text)
    bbox = draw.textbbox((0, 0), t, font=f)
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    draw.text((cx - w / 2 - bbox[0], cy - h / 2 - bbox[1]), t, font=f, fill=color)


def _wrap_text(draw, text, font, max_width):
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        trial = (cur + " " + w).strip()
        bbox = draw.textbbox((0, 0), trial, font=font)
        if bbox[2] - bbox[0] > max_width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


def _draw_wrapped_centered(draw, cx, y_start, text, size, color, max_width, line_height, max_lines=3):
    if not text:
        return
    f = _font_for(text, size)
    lines = _wrap_text(draw, text, f, max_width)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1].rstrip() + "…"
    y = y_start
    for line in lines:
        t = _shaped(line)
        bbox = draw.textbbox((0, 0), t, font=f)
        w = bbox[2] - bbox[0]
        draw.text((cx - w / 2 - bbox[0], y), t, font=f, fill=color)
        y += line_height


def generate_certificate_pdf(student_name, course_title, description, date_str, teacher_name):
    """Returns a BytesIO buffer containing the rendered certificate as a PDF."""
    im = Image.open(TEMPLATE_PATH).convert("RGB")
    draw = ImageDraw.Draw(im)

    # Patch out the instance-specific regions baked into the source template.
    draw.rectangle([200, 1000, 2140, 1125], fill=BG)   # description paragraph
    draw.rectangle([500, 1190, 2140, 1250], fill=BG)   # "Date:" / "Durée:" labels row
    draw.rectangle([700, 1130, 1600, 1525], fill=BG)   # stamp + signature block

    _draw_centered(draw, 1170, 683, student_name, 56, NAVY, bold=True)
    draw.line([(1170 - 300, 725), (1170 + 300, 725)], fill=(212, 175, 55), width=2)

    _draw_centered(draw, 1170, 965, course_title, 42, NAVY, bold=True)

    if description:
        _draw_wrapped_centered(draw, 1170, 1015, description, 26, GREY, 1750, 40)

    _draw_centered(draw, 1050, 1224, "Date:", 30, NAVY, bold=True)
    _draw_centered(draw, 1290, 1224, date_str, 30, NAVY)

    # Company stamp, re-pasted after the patch so it survives every render.
    stamp = Image.open(STAMP_PATH).convert("RGBA")
    stamp_w = 220
    stamp_h = round(stamp.height * stamp_w / stamp.width)
    stamp = stamp.resize((stamp_w, stamp_h), Image.LANCZOS)
    stamp_x = 1170 - stamp_w // 2
    stamp_y = 1265
    im.paste(stamp, (stamp_x, stamp_y), stamp)

    _draw_centered(draw, 1170, stamp_y + stamp_h + 32, "Formateur(trice)", 26, GREY)
    _draw_centered(draw, 1170, stamp_y + stamp_h + 80, teacher_name, 34, NAVY, bold=True)

    buffer = BytesIO()
    im.save(buffer, format="PDF", resolution=200.0)
    buffer.seek(0)
    return buffer
