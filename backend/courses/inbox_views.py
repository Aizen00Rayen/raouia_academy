"""Messages between the academy (Raouia, any admin) and its members.

Every member (student or manager) has one private thread with the academy.
Admins see every thread, can open one with any member and answer.

Member side
  GET  /api/inbox/                     – own thread and its messages (marks the academy's as read)
  POST /api/inbox/                     – {body} send a message to the academy
  GET  /api/inbox/unread/              – {unread} academy messages not read yet

Admin side
  GET  /api/admin/inbox/               – threads, newest first (?q= search, ?unread=1)
  POST /api/admin/inbox/start/         – {user_id} open (or find) the thread with a member
  GET  /api/admin/inbox/<id>/          – one thread and its messages (marks the member's as read)
  POST /api/admin/inbox/<id>/send/     – {body} answer as the academy
"""
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Max, OuterRef, Q, Subquery
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from .models import Conversation, Message
from .permissions import IsAdmin
from .throttles import WriteTextThrottle as MessageThrottle  # limits sending, never reading

User = get_user_model()

MAX_BODY = 4000


def _display_name(user):
    if user is None:
        return ""
    return (user.full_name or "").strip() or f"{user.first_name} {user.last_name}".strip() or user.username


def _message(m, viewer_is_admin):
    """A message as either side sees it. Members see the academy as one voice
    (the instructor's name), never which admin account answered."""
    if m.from_academy:
        author = _display_name(m.sender) if viewer_is_admin else settings.INSTRUCTOR_NAME
    else:
        author = _display_name(m.sender)
    return {
        "id": m.id,
        "body": m.body,
        "from_academy": m.from_academy,
        "author": author,
        "sent_at": m.sent_at.isoformat(),
        "is_read": m.is_read,
    }


def _coaching_until(u):
    """Last day of the member's running one-month follow-up, if any."""
    from django.utils import timezone
    from .models import Enrollment
    day = (Enrollment.objects.filter(student=u, is_approved=True, coaching_until__gte=timezone.localdate())
           .order_by('-coaching_until').values_list('coaching_until', flat=True).first())
    return day.isoformat() if day else None


def _member(u):
    return {
        "coaching_until": _coaching_until(u),
        "id": u.id,
        "name": _display_name(u),
        "email": u.email,
        "phone": u.phone,
        "role": u.role,
        "date_joined": u.date_joined.isoformat(),
    }


def _clean_body(request):
    body = str(request.data.get("body", "") or "").strip()
    if not body:
        return None, Response({"error": "Le message est vide."}, status=status.HTTP_400_BAD_REQUEST)
    if len(body) > MAX_BODY:
        return None, Response({"error": f"Message trop long ({MAX_BODY} caractères max)."}, status=status.HTTP_400_BAD_REQUEST)
    return body, None


def _post(conv, sender, body, from_academy):
    with transaction.atomic():
        msg = Message.objects.create(conversation=conv, sender=sender, body=body, from_academy=from_academy)
        conv.save(update_fields=["updated_at"])
    return msg


# ── Member side ──────────────────────────────────────────────────────────────

def _is_member(user):
    return user.role != "admin"


@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([MessageThrottle])
def my_inbox(request):
    user = request.user
    if not _is_member(user):
        return Response({"error": "Les administrateurs utilisent la messagerie de l'académie."}, status=403)
    if request.method == "GET":
        conv = Conversation.objects.filter(member=user).first()
        if conv is None:
            return Response({"id": None, "academy_name": settings.INSTRUCTOR_NAME, "messages": []})
        conv.messages.filter(from_academy=True, is_read=False).update(is_read=True)
        return Response({
            "id": conv.id,
            "academy_name": settings.INSTRUCTOR_NAME,
            "messages": [_message(m, False) for m in conv.messages.select_related("sender")],
        })
    body, error = _clean_body(request)
    if error:
        return error
    conv, _ = Conversation.objects.get_or_create(member=user)
    msg = _post(conv, user, body, from_academy=False)
    return Response(_message(msg, False), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def my_inbox_unread(request):
    if not _is_member(request.user):
        return Response({"unread": 0})
    unread = Message.objects.filter(conversation__member=request.user, from_academy=True, is_read=False).count()
    return Response({"unread": unread})


# ── Admin side ───────────────────────────────────────────────────────────────

def _thread_rows(qs):
    last = Message.objects.filter(conversation=OuterRef("pk")).order_by("-sent_at", "-id")
    qs = qs.select_related("member").annotate(
        unread=Count("messages", filter=Q(messages__from_academy=False, messages__is_read=False)),
        last_body=Subquery(last.values("body")[:1]),
        last_from_academy=Subquery(last.values("from_academy")[:1]),
        last_at=Max("messages__sent_at"),
    )
    return [
        {
            "id": c.id,
            "member": _member(c.member),
            "unread": c.unread,
            "last_message": ({"body": c.last_body[:140], "from_academy": c.last_from_academy,
                              "sent_at": c.last_at.isoformat() if c.last_at else None}
                             if c.last_body is not None else None),
            "updated_at": c.updated_at.isoformat(),
        }
        for c in qs
    ]


@api_view(["GET"])
@permission_classes([IsAdmin])
def admin_inbox(request):
    qs = Conversation.objects.all().order_by("-updated_at")
    q = str(request.GET.get("q", "")).strip()[:100]
    if q:
        qs = qs.filter(Q(member__full_name__icontains=q) | Q(member__username__icontains=q)
                       | Q(member__email__icontains=q) | Q(member__phone__icontains=q))
    rows = _thread_rows(qs[:300])
    if request.GET.get("unread") == "1":
        rows = [r for r in rows if r["unread"]]
    total_unread = Message.objects.filter(from_academy=False, is_read=False).count()
    return Response({"threads": rows, "unread": total_unread})


@api_view(["POST"])
@permission_classes([IsAdmin])
def admin_inbox_start(request):
    try:
        member = User.objects.get(pk=int(request.data.get("user_id")), is_active=True)
    except (TypeError, ValueError):
        return Response({"error": "user_id requis."}, status=400)
    except User.DoesNotExist:
        return Response({"error": "Utilisateur introuvable."}, status=404)
    if not _is_member(member):
        return Response({"error": "Impossible d'écrire à un administrateur."}, status=400)
    conv, created = Conversation.objects.get_or_create(member=member)
    return Response(_thread_rows(Conversation.objects.filter(pk=conv.pk))[0], status=201 if created else 200)


def _admin_conv(pk):
    return Conversation.objects.select_related("member").filter(pk=pk).first()


@api_view(["GET"])
@permission_classes([IsAdmin])
def admin_inbox_thread(request, pk):
    conv = _admin_conv(pk)
    if conv is None:
        return Response({"error": "Conversation introuvable."}, status=404)
    conv.messages.filter(from_academy=False, is_read=False).update(is_read=True)
    return Response({
        "id": conv.id,
        "member": _member(conv.member),
        "messages": [_message(m, True) for m in conv.messages.select_related("sender")],
    })


@api_view(["POST"])
@permission_classes([IsAdmin])
@throttle_classes([MessageThrottle])
def admin_inbox_send(request, pk):
    conv = _admin_conv(pk)
    if conv is None:
        return Response({"error": "Conversation introuvable."}, status=404)
    body, error = _clean_body(request)
    if error:
        return error
    msg = _post(conv, request.user, body, from_academy=True)
    return Response(_message(msg, True), status=status.HTTP_201_CREATED)
