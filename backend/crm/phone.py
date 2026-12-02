"""Algerian mobile numbers: 05/06/07 + 8 digits, with or without +213 / 00213."""
import re

_DIGITS = re.compile(r"\D+")


def normalize_phone(raw) -> str | None:
    """Return 0XXXXXXXXX, or None when it is not an Algerian mobile number."""
    digits = _DIGITS.sub("", str(raw or ""))
    if digits.startswith("00213"):
        digits = "0" + digits[5:]
    elif digits.startswith("213"):
        digits = "0" + digits[3:]
    elif len(digits) == 9 and digits[0] in "567":
        digits = "0" + digits
    return digits if re.fullmatch(r"0[567]\d{8}", digits) else None


def international(phone: str) -> str:
    """0661234567 -> 213661234567 (for wa.me links)."""
    return "213" + phone[1:] if phone.startswith("0") else phone
