"""The three offers of a course, and what each one opens.

    course    the video lessons and the certificate      Training.price_dzd
    book      + the PDF book (the course's PDF files)    Training.price_book_dzd
    coaching  + one month of follow-up with Raouia       Training.price_coaching_dzd

An offer is on sale when it has a price. A higher offer includes the lower ones.
"""
from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

COURSE, BOOK, COACHING = 'course', 'book', 'coaching'
OFFERS = (COURSE, BOOK, COACHING)
RANK = {COURSE: 0, BOOK: 1, COACHING: 2}


def base_price(course, offer):
    """List price of an offer before discounts, or None when it is not on sale."""
    value = {COURSE: course.price_dzd, BOOK: course.price_book_dzd, COACHING: course.price_coaching_dzd}.get(offer)
    return Decimal(value) if value is not None else None


def available(course):
    return [o for o in OFFERS if base_price(course, o) is not None]


def includes_book(offer):
    return RANK.get(offer, 0) >= RANK[BOOK]


def best(a, b):
    return a if RANK.get(a, 0) >= RANK.get(b, 0) else b


def coaching_end(course, start=None):
    return (start or timezone.localdate()) + timedelta(days=course.coaching_days or 30)
