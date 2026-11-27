"""Audit trail helper. Never raises: auditing must not break the action itself."""
import ipaddress
import logging

logger = logging.getLogger('courses.audit')


def client_ip(request):
    """Client IP as resolved by nginx (X-Forwarded-For set to $remote_addr)."""
    if request is None:
        return None
    xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
    ip = xff.split(',')[-1].strip() if xff else request.META.get('REMOTE_ADDR')
    try:
        return str(ipaddress.ip_address(ip)) if ip else None
    except ValueError:
        return None


def audit(request, action, target=None, **details):
    from .models import AuditLog
    user = getattr(request, 'user', None)
    actor = user if user is not None and user.is_authenticated else None
    try:
        AuditLog.objects.create(
            actor=actor,
            actor_username=getattr(actor, 'username', '') or '',
            action=action[:64],
            target_type=type(target).__name__[:64] if target is not None else '',
            target_id=str(getattr(target, 'pk', '') or '')[:64],
            details={k: (v if isinstance(v, (int, float, bool, type(None))) else str(v)[:500]) for k, v in details.items()},
            ip_address=client_ip(request),
        )
    except Exception:
        logger.exception("Audit log write failed for action=%s", action)
    logger.info("AUDIT %s by %s on %s#%s %s", action, getattr(actor, 'username', '-'),
                type(target).__name__ if target is not None else '-', getattr(target, 'pk', '-'), details)
