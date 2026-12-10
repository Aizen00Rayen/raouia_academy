"""Funnel form and CRM API. Roles and rules: docs/CRM_FUNNEL_PLAN.md."""
import csv
import math
from datetime import datetime, time, timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from courses.audit import audit
from courses.throttles import WriteTextThrottle
from courses.models import Payment, Training
from users.sessions import end_all_sessions
from .models import CrmSettings, Lead
from .phone import international, normalize_phone
from .services import (assign, auto_assign, can_edit, is_crm_admin, is_crm_user, is_supervisor, log, set_status,
                       visible_leads)

User = get_user_model()


class IsCrmUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_crm_user(request.user)


class LeadThrottle(AnonRateThrottle):
    """Per IP, signed in or not: the form is public."""
    scope = 'lead'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


def _clean(value, max_len):
    return str(value or "").strip()[:max_len]


def _choice(value, choices):
    value = _clean(value, 20)
    return value if value in dict(choices) else ""


def _name(u):
    return ((u.full_name or "").strip() or u.username) if u else ""


def _lead(lead, detail=False):
    data = {
        "id": lead.id,
        "code": lead.code,
        "full_name": lead.full_name,
        "phone": lead.phone,
        "whatsapp": international(lead.phone),
        "email": lead.email,
        "wilaya": lead.wilaya,
        "level": lead.level,
        "goal": lead.goal,
        "best_time": lead.best_time,
        "offer": lead.offer,
        "message": lead.message,
        "status": lead.status,
        "position": lead.position,
        "assigned_to": ({"id": lead.assigned_to_id, "name": _name(lead.assigned_to)} if lead.assigned_to_id else None),
        "next_call_at": lead.next_call_at.isoformat() if lead.next_call_at else None,
        "not_fit_reason": lead.not_fit_reason,
        "source": lead.source,
        "utm_source": lead.utm_source,
        "utm_campaign": lead.utm_campaign,
        "course_id": lead.course_id,
        "paid": bool(lead.paid_at),
        "paid_at": lead.paid_at.isoformat() if lead.paid_at else None,
        "first_contacted_at": lead.first_contacted_at.isoformat() if lead.first_contacted_at else None,
        "created_at": lead.created_at.isoformat(),
        "updated_at": lead.updated_at.isoformat(),
    }
    if detail:
        data.update({
            "utm_medium": lead.utm_medium,
            "utm_content": lead.utm_content,
            "referrer": lead.referrer,
            "confirmed_at": lead.confirmed_at.isoformat() if lead.confirmed_at else None,
            "converted_user": ({"id": lead.converted_user_id, "name": _name(lead.converted_user)}
                               if lead.converted_user_id else None),
            "checkout_link": _checkout_link(lead),
            "activities": [
                {"id": a.id, "kind": a.kind, "text": a.text, "from_status": a.from_status, "to_status": a.to_status,
                 "actor": _name(a.actor), "created_at": a.created_at.isoformat()}
                for a in lead.activities.select_related('actor')[:200]
            ],
        })
    return data


def _main_course():
    """The course the funnel sells: the featured one, else the most bought."""
    return (Training.objects.filter(status=Training.STATUS_APPROVED)
            .annotate(n=Count('enrollments')).order_by('-is_featured', '-n', 'id').first())


def _checkout_link(lead):
    course_id = lead.course_id or getattr(_main_course(), 'id', None)
    base = f"https://{settings.SITE_DOMAIN}"
    offer = f"&offer={lead.offer}" if lead.offer else ""
    return f"{base}/courses/{course_id}?ref={lead.code}{offer}" if course_id else f"{base}/courses?ref={lead.code}"


# ── Public funnel form ───────────────────────────────────────────────────────

@api_view(["POST"])
@permission_classes([permissions.AllowAny])
@throttle_classes([LeadThrottle])
def funnel_lead(request):
    d = request.data
    if _clean(d.get("website"), 200):  # honeypot: bots fill every field
        return Response({"ok": True}, status=201)
    full_name = _clean(d.get("full_name"), 120)
    phone = normalize_phone(d.get("phone"))
    errors = {}
    if len(full_name) < 2:
        errors["full_name"] = ["Indiquez votre nom."]
    if not phone:
        errors["phone"] = ["Numéro de mobile algérien attendu (05, 06 ou 07…)."]
    email = _clean(d.get("email"), 254)
    if email:
        try:
            validate_email(email)
        except DjangoValidationError:
            errors["email"] = ["E-mail invalide."]
    if errors:
        return Response(errors, status=400)

    fields = dict(
        full_name=full_name, email=email, wilaya=_clean(d.get("wilaya"), 60),
        level=_choice(d.get("level"), Lead.LEVEL_CHOICES), goal=_choice(d.get("goal"), Lead.GOAL_CHOICES),
        best_time=_choice(d.get("best_time"), Lead.TIME_CHOICES), message=_clean(d.get("message"), 1000),
        offer=_choice(d.get("offer"), Lead.OFFER_CHOICES),
    )
    tracking = {k: _clean(d.get(k), 100 if k in ("utm_source", "utm_medium") else 150)
                for k in ("utm_source", "utm_medium", "utm_campaign", "utm_content")}
    tracking["referrer"] = _clean(d.get("referrer"), 300)

    with transaction.atomic():
        existing = (Lead.objects.select_for_update().filter(phone=phone, status__in=Lead.OPEN_STATUSES)
                    .order_by('-created_at').first())
        if existing:
            # Anyone can type a phone number: a resubmission only fills empty
            # fields and never overwrites what the person (or the team) set.
            # What differs is kept in the history for the confirmatrice.
            filled = [k for k, v in fields.items() if v and not getattr(existing, k)]
            for k in filled:
                setattr(existing, k, fields[k])
            if filled:
                existing.save(update_fields=filled + ["updated_at"])
            differs = [f"{k}: {v}" for k, v in fields.items() if v and k not in filled and getattr(existing, k) != v]
            log(existing, None, 'resubmitted', text="\n".join(differs)[:2000])
            return Response({"ok": True}, status=200)
        course = None
        try:
            course = Training.objects.filter(pk=int(d.get("course_id")), status=Training.STATUS_APPROVED).first()
        except (TypeError, ValueError):
            pass
        lead = Lead.objects.create(phone=phone, source='funnel', course=course or _main_course(), **fields, **tracking)
        log(lead, None, 'created', text=tracking["utm_source"])
        auto_assign(lead)
    return Response({"ok": True}, status=201)


# ── Leads ────────────────────────────────────────────────────────────────────

def _filtered(request):
    qs = visible_leads(request.user)
    p = request.GET
    if p.get("status") in dict(Lead.STATUS_CHOICES):
        qs = qs.filter(status=p["status"])
    agent = p.get("assigned")
    if agent == "none":
        qs = qs.filter(assigned_to__isnull=True)
    elif agent == "me":
        qs = qs.filter(assigned_to=request.user)
    elif agent and agent.isdigit() and is_supervisor(request.user):
        qs = qs.filter(assigned_to_id=int(agent))
    if p.get("paid") == "1":
        qs = qs.filter(paid_at__isnull=False)
    q = _clean(p.get("q"), 80)
    if q:
        digits = "".join(c for c in q if c.isdigit())
        cond = Q(full_name__icontains=q) | Q(wilaya__icontains=q) | Q(email__icontains=q) | Q(code__iexact=q)
        if len(digits) >= 3:
            cond |= Q(phone__contains=digits[-9:] if len(digits) > 9 else digits)
        qs = qs.filter(cond)
    start, end = _range(request)
    if p.get("from") or p.get("to"):
        qs = qs.filter(created_at__gte=start, created_at__lt=end)
    if p.get("board") == "1":
        # The board keeps open leads, and closed ones from the last 30 days.
        qs = qs.filter(Q(status__in=Lead.OPEN_STATUSES) | Q(updated_at__gte=timezone.now() - timedelta(days=30)))
    if p.get("due") == "1":
        qs = qs.filter(status=Lead.CALLBACK, next_call_at__lte=timezone.now() + timedelta(hours=1))
    return qs


@api_view(["GET", "POST"])
@permission_classes([IsCrmUser])
def leads(request):
    if request.method == "GET":
        qs = _filtered(request).order_by('position', '-created_at')
        try:
            limit = max(1, min(int(request.GET.get("limit", 1000)), 2000))
        except ValueError:
            limit = 1000
        return Response([_lead(x) for x in qs[:limit]])

    d = request.data
    full_name, phone = _clean(d.get("full_name"), 120), normalize_phone(d.get("phone"))
    if len(full_name) < 2 or not phone:
        return Response({"error": "Nom et numéro de mobile valides requis."}, status=400)
    lead = Lead.objects.create(
        full_name=full_name, phone=phone, source='manual', email=_clean(d.get("email"), 254),
        wilaya=_clean(d.get("wilaya"), 60), level=_choice(d.get("level"), Lead.LEVEL_CHOICES),
        goal=_choice(d.get("goal"), Lead.GOAL_CHOICES), message=_clean(d.get("message"), 1000),
        offer=_choice(d.get("offer"), Lead.OFFER_CHOICES),
        utm_source=_clean(d.get("utm_source"), 100) or "manual", course=_main_course(),
    )
    log(lead, request.user, 'created', text="manual")
    if request.user.role == 'confirmatrice':
        assign(lead, request.user, request.user)
    else:
        auto_assign(lead)
    lead.refresh_from_db()
    return Response(_lead(lead, detail=True), status=201)


def _get_lead(request, pk):
    return visible_leads(request.user).filter(pk=pk).first()


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsCrmUser])
def lead_detail(request, pk):
    lead = _get_lead(request, pk)
    if lead is None:
        return Response({"error": "Lead introuvable."}, status=404)
    if request.method == "GET":
        return Response(_lead(lead, detail=True))
    if request.method == "DELETE":
        if not is_crm_admin(request.user):
            return Response({"error": "Réservé à l'administration."}, status=403)
        audit(request, 'crm.lead.delete', lead, phone=lead.phone, name=lead.full_name)
        lead.delete()
        return Response(status=204)

    if not can_edit(request.user, lead):
        return Response({"error": "Ce lead est suivi par une autre confirmatrice."}, status=403)
    d = request.data
    with transaction.atomic():
        lead = Lead.objects.select_for_update().get(pk=lead.pk)
        # Working a pool lead makes it yours.
        if lead.assigned_to_id is None and request.user.role == 'confirmatrice':
            assign(lead, request.user, request.user, note=f"claim → {_name(request.user)}")
        if "position" in d:
            try:
                position = float(d["position"])
            except (TypeError, ValueError):
                position = None
            if position is not None and math.isfinite(position) and abs(position) < 1e9:
                lead.position = position
                lead.save(update_fields=["position"])
        if "next_call_at" in d:
            when = parse_datetime(str(d["next_call_at"] or "")) if d["next_call_at"] else None
            if d["next_call_at"] and when is None:
                return Response({"next_call_at": ["Date invalide."]}, status=400)
            if when and timezone.is_naive(when):
                when = timezone.make_aware(when)
            lead.next_call_at = when
            lead.save(update_fields=["next_call_at", "updated_at"])
            if when:
                set_status(lead, Lead.CALLBACK, request.user)
                log(lead, request.user, 'note', text=f"rappel: {timezone.localtime(when):%d/%m %H:%M}")
        if "status" in d:
            new = str(d["status"])
            if new not in dict(Lead.STATUS_CHOICES):
                return Response({"status": ["Statut inconnu."]}, status=400)
            set_status(lead, new, request.user, reason=_clean(d.get("reason"), 255))
        edits = {}
        for field, max_len in (("full_name", 120), ("email", 254), ("wilaya", 60), ("message", 1000)):
            if field in d:
                edits[field] = _clean(d[field], max_len)
        for field, choices in (("level", Lead.LEVEL_CHOICES), ("goal", Lead.GOAL_CHOICES), ("best_time", Lead.TIME_CHOICES),
                               ("offer", Lead.OFFER_CHOICES)):
            if field in d:
                edits[field] = _choice(d[field], choices)
        if "phone" in d:
            phone = normalize_phone(d["phone"])
            if not phone:
                return Response({"phone": ["Numéro de mobile invalide."]}, status=400)
            edits["phone"] = phone
        if edits.get("full_name") == "":
            return Response({"full_name": ["Nom requis."]}, status=400)
        changed = [k for k, v in edits.items() if getattr(lead, k) != v]
        if changed:
            for k in changed:
                setattr(lead, k, edits[k])
            lead.save(update_fields=changed + ["updated_at"])
            log(lead, request.user, 'edit', text=", ".join(changed))
    lead.refresh_from_db()
    return Response(_lead(lead, detail=True))


@api_view(["POST"])
@permission_classes([IsCrmUser])
@throttle_classes([WriteTextThrottle])
def lead_note(request, pk):
    lead = _get_lead(request, pk)
    if lead is None:
        return Response({"error": "Lead introuvable."}, status=404)
    if not can_edit(request.user, lead):
        return Response({"error": "Ce lead est suivi par une autre confirmatrice."}, status=403)
    kind = request.data.get("kind", "note")
    if kind not in ("note", "call", "whatsapp"):
        kind = "note"
    text = _clean(request.data.get("text"), 2000)
    if kind == "note" and not text:
        return Response({"text": ["Note vide."]}, status=400)
    with transaction.atomic():
        lead = Lead.objects.select_for_update().get(pk=lead.pk)
        if lead.assigned_to_id not in (None, request.user.id) and not is_supervisor(request.user):
            return Response({"error": "Ce lead est suivi par une autre confirmatrice."}, status=403)
        if lead.assigned_to_id is None and request.user.role == 'confirmatrice':
            assign(lead, request.user, request.user, note=f"claim → {_name(request.user)}")
    if kind in ("call", "whatsapp") and not lead.first_contacted_at:
        lead.first_contacted_at = timezone.now()
        lead.save(update_fields=["first_contacted_at"])
    act = log(lead, request.user, kind, text=text)
    return Response({"id": act.id, "kind": act.kind, "text": act.text, "actor": _name(request.user),
                     "created_at": act.created_at.isoformat(), "from_status": "", "to_status": ""}, status=201)


@api_view(["POST"])
@permission_classes([IsCrmUser])
def lead_assign(request, pk):
    lead = _get_lead(request, pk)
    if lead is None:
        return Response({"error": "Lead introuvable."}, status=404)
    raw = request.data.get("user_id")
    if not is_supervisor(request.user):
        # A confirmatrice may only take a lead from the pool.
        if lead.assigned_to_id is not None or (raw not in (None, "", request.user.id, str(request.user.id))):
            return Response({"error": "Seule la responsable peut réattribuer un lead."}, status=403)
        assign(lead, request.user, request.user, note=f"claim → {_name(request.user)}")
        return Response(_lead(lead, detail=True))
    target = None
    if raw not in (None, ""):
        try:
            target = User.objects.get(pk=int(raw), is_active=True, role__in=('confirmatrice', 'manager', 'admin'))
        except (TypeError, ValueError, User.DoesNotExist):
            return Response({"error": "Membre de l'équipe introuvable."}, status=400)
    if target != lead.assigned_to:
        assign(lead, target, request.user)
    return Response(_lead(lead, detail=True))


# ── Statistics ───────────────────────────────────────────────────────────────

def _range(request):
    tz = timezone.get_current_timezone()
    today = timezone.localdate()
    start = parse_date(request.GET.get("from") or "") or (today - timedelta(days=29))
    end = parse_date(request.GET.get("to") or "") or today
    if end < start:
        start, end = end, start
    start = max(start, end - timedelta(days=366))  # at most a year per request
    return (timezone.make_aware(datetime.combine(start, time.min), tz),
            timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), tz))


def _rates(row):
    total = row["leads"] or 0
    row["confirm_rate"] = round(row["confirmed"] / total * 100, 1) if total else 0
    row["pay_rate"] = round(row["paid"] / total * 100, 1) if total else 0
    return row


def _bucket(qs):
    data = qs.aggregate(
        leads=Count('id'),
        contacted=Count('id', filter=~Q(status=Lead.NEW)),
        confirmed=Count('id', filter=Q(status=Lead.CONFIRMED)),
        paid=Count('id', filter=Q(paid_at__isnull=False)),
        not_fit=Count('id', filter=Q(status=Lead.NOT_FIT)),
        open=Count('id', filter=Q(status__in=Lead.OPEN_STATUSES)),
    )
    times = [(l.first_contacted_at - l.created_at).total_seconds()
             for l in qs.filter(first_contacted_at__isnull=False).only('created_at', 'first_contacted_at')]
    data["avg_first_contact_minutes"] = round(sum(times) / len(times) / 60) if times else None
    data["revenue"] = float(Payment.objects.filter(lead__in=qs, status=Payment.PAID).aggregate(s=Sum('amount'))['s'] or 0)
    return _rates(data)


@api_view(["GET"])
@permission_classes([IsCrmUser])
def stats(request):
    user = request.user
    start, end = _range(request)
    base = Lead.objects.filter(created_at__gte=start, created_at__lt=end)
    mine = not is_supervisor(user)
    scope = base.filter(assigned_to=user) if mine else base

    daily = {r["day"]: r for r in scope.annotate(day=TruncDate('created_at')).values('day')
             .annotate(leads=Count('id'), confirmed=Count('id', filter=Q(status=Lead.CONFIRMED)),
                       paid=Count('id', filter=Q(paid_at__isnull=False)))}
    days, d = [], timezone.localtime(start).date()
    last = timezone.localtime(end).date()
    while d < last:
        r = daily.get(d, {})
        days.append({"date": d.isoformat(), "leads": r.get("leads", 0), "confirmed": r.get("confirmed", 0), "paid": r.get("paid", 0)})
        d += timedelta(days=1)

    result = {
        "from": timezone.localtime(start).date().isoformat(),
        "to": (timezone.localtime(end).date() - timedelta(days=1)).isoformat(),
        "totals": _bucket(scope),
        "by_status": dict(scope.values_list('status').annotate(n=Count('id')).values_list('status', 'n')),
        "daily": days,
        "callbacks_due": visible_leads(user).filter(
            status=Lead.CALLBACK, next_call_at__lte=timezone.now() + timedelta(hours=1),
            **({"assigned_to": user} if mine else {})).count(),
        "pool": Lead.objects.filter(assigned_to__isnull=True, status__in=Lead.OPEN_STATUSES).count(),
    }
    if not mine:
        result["by_source"] = list(base.values('utm_source').annotate(n=Count('id')).order_by('-n')[:10])
        result["by_wilaya"] = list(base.exclude(wilaya="").values('wilaya').annotate(n=Count('id')).order_by('-n')[:10])
        result["by_level"] = dict(base.exclude(level="").values_list('level').annotate(n=Count('id')).values_list('level', 'n'))
    agents = User.objects.filter(role='confirmatrice') if not mine else User.objects.filter(pk=user.pk)
    rows = []
    for agent in agents.order_by('-is_active', 'full_name', 'username'):
        row = _bucket(base.filter(assigned_to=agent))
        row.update({"id": agent.id, "name": _name(agent), "is_active": agent.is_active})
        rows.append(row)
    if not mine:
        row = _bucket(base.filter(assigned_to__isnull=True))
        row.update({"id": None, "name": "", "is_active": True})
        rows.append(row)
    result["agents"] = rows
    return Response(result)


@api_view(["GET"])
@permission_classes([IsCrmUser])
def export(request):
    if not is_supervisor(request.user):
        return Response({"error": "Réservé à la responsable."}, status=403)
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="leads.csv"'
    response.write("﻿")  # Excel opens UTF-8 (Arabic) correctly with a BOM

    def safe(v):
        text = str(v or "")
        return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text

    w = csv.writer(response)
    w.writerow(["code", "date", "nom", "téléphone", "e-mail", "wilaya", "niveau", "objectif", "offre", "statut", "confirmatrice",
                "payé", "source", "campagne", "raison"])
    for lead in _filtered(request).order_by('-created_at')[:20000]:
        w.writerow([safe(x) for x in (
            lead.code, timezone.localtime(lead.created_at).strftime("%Y-%m-%d %H:%M"), lead.full_name, lead.phone,
            lead.email, lead.wilaya, lead.level, lead.goal, lead.offer, lead.status, _name(lead.assigned_to),
            "oui" if lead.paid_at else "", lead.utm_source, lead.utm_campaign, lead.not_fit_reason)])
    audit(request, 'crm.export', None)
    return response


# ── Team and settings ────────────────────────────────────────────────────────

def _member(u):
    open_count = Lead.objects.filter(assigned_to=u, status__in=Lead.OPEN_STATUSES).count()
    return {"id": u.id, "name": _name(u), "full_name": u.full_name, "email": u.email, "phone": u.phone,
            "username": u.username, "is_active": u.is_active, "open_leads": open_count,
            "last_login": u.last_login.isoformat() if u.last_login else None, "date_joined": u.date_joined.isoformat()}


@api_view(["GET", "POST"])
@permission_classes([IsCrmUser])
def team(request):
    if request.method == "GET":
        if not is_supervisor(request.user):
            return Response({"error": "Réservé à la responsable."}, status=403)
        return Response([_member(u) for u in User.objects.filter(role='confirmatrice').order_by('-is_active', 'full_name')])
    if not is_crm_admin(request.user):
        return Response({"error": "Réservé à l'administration."}, status=403)
    from users.serializers import username_from_email
    d = request.data
    full_name, email = _clean(d.get("full_name"), 120), _clean(d.get("email"), 254).lower()
    phone_raw = _clean(d.get("phone"), 30)
    password = str(d.get("password") or "")
    errors = {}
    if len(full_name) < 2:
        errors["full_name"] = ["Nom requis."]
    try:
        validate_email(email)
        if User.objects.filter(email__iexact=email).exists():
            errors["email"] = ["Un compte existe déjà avec cet e-mail."]
    except DjangoValidationError:
        errors["email"] = ["E-mail invalide."]
    candidate = User(email=email, full_name=full_name)
    try:
        validate_password(password, user=candidate)
    except DjangoValidationError as exc:
        errors["password"] = exc.messages
    if errors:
        return Response(errors, status=400)
    user = User(username=username_from_email(email), email=email, full_name=full_name,
                phone=normalize_phone(phone_raw) or phone_raw, role='confirmatrice', is_approved=True)
    user.set_password(password)
    user.save()
    audit(request, 'crm.team.create', user, email=email)
    return Response(_member(user), status=201)


@api_view(["PATCH"])
@permission_classes([IsCrmUser])
def team_member(request, pk):
    if not is_crm_admin(request.user):
        return Response({"error": "Réservé à l'administration."}, status=403)
    user = User.objects.filter(pk=pk, role='confirmatrice').first()
    if user is None:
        return Response({"error": "Confirmatrice introuvable."}, status=404)
    d = request.data
    fields = []
    if "full_name" in d:
        name = _clean(d["full_name"], 120)
        if len(name) < 2:
            return Response({"full_name": ["Nom requis."]}, status=400)
        user.full_name = name
        fields.append("full_name")
    if "phone" in d:
        raw = _clean(d["phone"], 30)
        user.phone = normalize_phone(raw) or raw
        fields.append("phone")
    if d.get("password"):
        try:
            validate_password(str(d["password"]), user=user)
        except DjangoValidationError as exc:
            return Response({"password": exc.messages}, status=400)
        user.set_password(str(d["password"]))
        fields.append("password")
    deactivated = False
    if "is_active" in d:
        active = d["is_active"] in (True, "true", "1", 1)
        deactivated = user.is_active and not active
        user.is_active = active
        fields.append("is_active")
    if fields:
        user.save(update_fields=fields)
    if deactivated or "password" in fields:
        end_all_sessions(user)
    released = 0
    if deactivated:
        # Her open leads go back to the pool (or to the next confirmatrice).
        for lead in Lead.objects.filter(assigned_to=user, status__in=Lead.OPEN_STATUSES):
            assign(lead, None, request.user, note=f"{_name(user)} désactivée → pool")
            auto_assign(lead)
            released += 1
    audit(request, 'crm.team.update', user, fields=",".join(fields), released=released)
    data = _member(user)
    data["released"] = released
    return Response(data)


@api_view(["GET", "PATCH"])
@permission_classes([IsCrmUser])
def crm_settings(request):
    s = CrmSettings.load()
    if request.method == "PATCH":
        if not is_crm_admin(request.user):
            return Response({"error": "Réservé à l'administration."}, status=403)
        if "auto_assign" in request.data:
            s.auto_assign = request.data["auto_assign"] in (True, "true", "1", 1)
        if "whatsapp_template" in request.data:
            s.whatsapp_template = _clean(request.data["whatsapp_template"], 1500)
        s.save()
        audit(request, 'crm.settings.update', s, auto_assign=s.auto_assign)
    return Response({"auto_assign": s.auto_assign, "whatsapp_template": s.whatsapp_template})


@api_view(["GET"])
@permission_classes([IsCrmUser])
def me(request):
    u = request.user
    mine = Lead.objects.filter(assigned_to=u)
    return Response({
        "id": u.id, "name": _name(u), "role": u.role,
        "supervisor": is_supervisor(u), "admin": is_crm_admin(u),
        "new_leads": (Lead.objects if is_supervisor(u) else mine).filter(status=Lead.NEW).count(),
        "callbacks_due": (Lead.objects if is_supervisor(u) else mine).filter(
            status=Lead.CALLBACK, next_call_at__lte=timezone.now() + timedelta(hours=1)).count(),
        "pool": Lead.objects.filter(assigned_to__isnull=True, status__in=Lead.OPEN_STATUSES).count(),
    })

