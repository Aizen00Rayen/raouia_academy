"""Single source of truth for prices. Used both to display prices (serializers)
and to charge them (payment_views), so what the buyer sees is what they pay."""
from decimal import Decimal, ROUND_HALF_UP

# Paypart only accepts amounts in this range (DZD).
PAYPART_MIN_PRICE = 1000
PAYPART_MAX_PRICE = 5_000_000


def compute_price(item, coupon=None) -> Decimal:
    """base price - (expert + admin discount, capped at 100%) - coupon,
    rounded to whole dinars and clamped to Paypart's accepted range."""
    price = Decimal(item.price_dzd)
    total_discount = min((item.discount_percent or 0) + (item.admin_discount_percent or 0), 100)
    if total_discount:
        price = price * (Decimal(100 - total_discount) / Decimal(100))
    if coupon is not None:
        price = price * (Decimal(100 - min(coupon.discount_percent, 100)) / Decimal(100))
    price = price.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return max(Decimal(PAYPART_MIN_PRICE), min(Decimal(PAYPART_MAX_PRICE), price))
