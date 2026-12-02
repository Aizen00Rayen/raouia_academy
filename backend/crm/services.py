"""CRM rules shared by the views and the payment flow."""
from django.contrib.auth import get_user_model
from django.db.models import Count, Max, Q
from django.utils import timezone

from .models import CrmSettings, Lead, LeadActivity
from .phone import normalize_phone

User = get_user_model()

CRM_ROLES = ('admin', 'manager', 'confirmatrice')


def is_crm_user(user) -> bool:
    return bool(user and user.is_authenticated and user.is_active and (user.role in CRM_ROLES or user.is_superuser))


def is_supervisor(user) -> bool:
    """Admins and managers see every lead and the whole team."""
    return bool(is_crm_user(user) and (user.role in ('admin', 'manager') or user.is_superuser))


def is_crm_admin(user) -> bool:
    return bool(is_crm_user(user) and (user.role == 'admin' or user.is_superuser))


def visible_leads(user):
    qs = Lead.objects.select_related('assigned_to', 'course', 'converted_user')
    if is_supervisor(user):
        return qs
    return qs.filter(Q(assigned_to=user) | Q(assigned_to__isnull=True))


def can_edit(user, lead) -> bool:
    """Supervisors edit everything; a confirmatrice edits her leads and may take pool leads."""
    return is_supervisor(user) or lead.assigned_to_id in (None, user.id)


def log(lead, actor, kind, text="", from_status="", to_status=""):
    return LeadActivity.objects.create(lead=lead, actor=actor if getattr(actor, 'is_authenticated', False) else None,
                                       kind=kind, text=text[:2000], from_status=from_status, to_status=to_status)


def active_confirmatrices():
    return User.objects.filter(role='confirmatrice', is_active=True)


def pick_confirmatrice():
    """The active confirmatrice with the fewest open leads; ties go to whoever
    received a lead longest ago (or never)."""
    candidates = (active_confirmatrices()
                  .annotate(open_count=Count('crm_leads', filter=Q(crm_leads__status__in=Lead.OPEN_STATUSES)),
                            last_assigned=Max('crm_leads__assigned_at'))
                  .order_by('open_count', 'last_assigned', 'id'))
    # NULL last_assigned (never received a lead) must come first on every database.
    rows = list(candidates)
    rows.sort(key=lambda u: (u.open_count, u.last_assigned is not None, u.last_assigned or timezone.now(), u.id))
    return rows[0] if rows else None


def assign(lead, user, actor=None, note=""):
    previous = lead.assigned_to
    lead.assigned_to = user
    lead.assigned_at = timezone.now() if user else None
    lead.save(update_fields=['assigned_to', 'assigned_at', 'updated_at'])
    who = (user.full_name or user.username) if user else "—"
    before = (previous.full_name or previous.username) if previous else "—"
    log(lead, actor, 'assign', text=note or f"{before} → {who}")


def auto_assign(lead):
    if not CrmSettings.load().auto_assign:
        return None
    agent = pick_confirmatrice()
    if agent:
        assign(lead, agent, actor=None, note=f"auto → {agent.full_name or agent.username}")
    return agent


def set_status(lead, status, actor, reason=""):
    """Change the pipeline status, keep the history and the milestone dates."""
    if status == lead.status:
        return False
    previous, now = lead.status, timezone.now()
    lead.status = status
    fields = ['status', 'updated_at']
    if previous == Lead.NEW and not lead.first_contacted_at:
        lead.first_contacted_at = now
        fields.append('first_contacted_at')
    if status == Lead.CONFIRMED and not lead.confirmed_at:
        lead.confirmed_at = now
        fields.append('confirmed_at')
    if status == Lead.NOT_FIT:
        lead.not_fit_reason = reason[:255]
        fields.append('not_fit_reason')
    if status != Lead.CALLBACK and lead.next_call_at:
        lead.next_call_at = None
        fields.append('next_call_at')
    lead.save(update_fields=fields)
    log(lead, actor, 'status', text=reason, from_status=previous, to_status=status)
    return True


def lead_for_payment(payment):
    """The lead a paid order belongs to: its ?ref= code, else the buyer's phone or e-mail."""
    if payment.lead_id:
        return payment.lead
    user = payment.user
    phone = normalize_phone(getattr(user, 'phone', ''))
    qs = Lead.objects.filter(paid_at__isnull=True)
    if phone:
        lead = qs.filter(phone=phone).order_by('-created_at').first()
        if lead:
            return lead
    if user.email:
        return qs.filter(email__iexact=user.email).order_by('-created_at').first()
    return None


def on_payment_approved(payment, actor=None):
    """Called inside approve_order's transaction."""
    lead = lead_for_payment(payment)
    if lead is None:
        return None
    if payment.lead_id != lead.id:
        payment.lead = lead
        payment.save(update_fields=['lead'])
    now = timezone.now()
    if lead.status != Lead.CONFIRMED:
        set_status(lead, Lead.CONFIRMED, actor, reason="paid")
    lead.paid_at = lead.paid_at or now
    lead.converted_user = payment.user
    lead.save(update_fields=['paid_at', 'converted_user', 'updated_at'])
    log(lead, actor, 'paid', text=f"{payment.amount} DA · {payment.redirection_tag or payment.id}")
    return lead
