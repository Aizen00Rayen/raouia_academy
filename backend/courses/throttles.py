"""Rate limits for abuse-prone endpoints (rates in settings.REST_FRAMEWORK).

Limits are keyed on the user id when logged in, otherwise the client IP
(resolved through nginx's X-Forwarded-For, see NUM_PROXIES).
"""
from rest_framework.throttling import SimpleRateThrottle


class _ScopeThrottle(SimpleRateThrottle):
    only_unsafe_methods = False

    def get_cache_key(self, request, view):
        if self.only_unsafe_methods and request.method in ('GET', 'HEAD', 'OPTIONS'):
            return None  # not throttled
        ident = request.user.pk if request.user and request.user.is_authenticated else self.get_ident(request)
        return self.cache_format % {'scope': self.scope, 'ident': ident}


class CouponThrottle(_ScopeThrottle):
    scope = 'coupon'


class PaymentThrottle(_ScopeThrottle):
    scope = 'payment'


class PaymentVerifyThrottle(_ScopeThrottle):
    scope = 'payment_verify'


class BrandRequestThrottle(_ScopeThrottle):
    scope = 'brand_request'
    only_unsafe_methods = True


class WriteTextThrottle(_ScopeThrottle):
    """Comments, chat messages, complaints: limit posting, never reading."""
    scope = 'write_text'
    only_unsafe_methods = True
