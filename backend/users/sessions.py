"""Limit how many devices can be signed in to one account at the same time.

A "session" is a refresh token that has not expired and is not blacklisted
(simplejwt records every issued and rotated refresh token as an
OutstandingToken). When someone signs in, the new session is kept together
with the most recently used others, up to MAX_ACTIVE_SESSIONS; older ones are
blacklisted, so those devices can no longer refresh and are signed out when
their current access token expires (15 minutes at most).

This discourages sharing one paid account between several people. Admin
accounts are not limited.
"""
from django.conf import settings
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken


def _limit():
    return int(getattr(settings, 'MAX_ACTIVE_SESSIONS', 2))


def active_sessions(user):
    """Unexpired, non-blacklisted refresh tokens of the user, newest first."""
    return (OutstandingToken.objects
            .filter(user=user, expires_at__gt=timezone.now(), blacklistedtoken__isnull=True)
            .order_by('-created_at', '-id'))


def enforce_session_limit(user, new_refresh):
    """Call right after issuing `new_refresh` (str or RefreshToken) at sign-in.
    Returns how many older sessions were ended."""
    limit = _limit()
    if limit <= 0 or user.role == 'admin':
        return 0
    jti = (new_refresh if isinstance(new_refresh, RefreshToken) else RefreshToken(new_refresh))['jti']
    others = [t for t in active_sessions(user) if t.jti != jti]
    excess = others[max(limit - 1, 0):]
    for token in excess:
        BlacklistedToken.objects.get_or_create(token=token)
    return len(excess)


def end_all_sessions(user):
    """Sign the user out everywhere (password reset, admin action)."""
    tokens = list(active_sessions(user))
    for token in tokens:
        BlacklistedToken.objects.get_or_create(token=token)
    return len(tokens)
