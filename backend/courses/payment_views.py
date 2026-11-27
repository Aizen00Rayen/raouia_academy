"""
Order and payment views.

Buyers pay by CCP / BaridiMob and upload the transfer receipt; an admin or a
manager checks it and approves (the course opens) or rejects it with a reason.
Card payment (Chargily) will plug in here later.

GET/PATCH /api/payment/ccp-details/            – Transfer details (public) / edit (admin)
POST      /api/payment/orders/                 – Create an order with its receipt
GET       /api/payment/orders/<id>/receipt/    – Receipt file (buyer or reviewer)
GET       /api/payment/orders/review/          – Orders to review (admin, manager)
POST      /api/payment/orders/<id>/approve/    – Approve: open access (admin, manager)
POST      /api/payment/orders/<id>/reject/     – Reject with a reason (admin, manager)
GET       /api/payment/my-payments/            – The buyer's own orders
GET       /api/payment/admin-payments/         – All payments + exports (admin)
POST      /api/payment/validate-coupon/        – Validate a coupon code
GET/POST  /api/payment/coupons/                – Coupons (admin)
"""
import logging
import os
import secrets
import string
from io import BytesIO
from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.http import HttpResponse
from django.db import transaction
from django.db.models import Sum, Count, Q, F
from django.db.models.functions import TruncMonth

from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework import permissions

from openpyxl import Workbook
from openpyxl.styles import Font
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle

from .models import Training, Book, Payment, PaymentSettings, BookPurchase, Enrollment, Coupon, Conversation
from .audit import audit
from .pricing import compute_price
from .permissions import IsAdmin, IsPaymentReviewer, is_admin, is_payment_reviewer
from .throttles import CouponThrottle, PaymentThrottle
from .media_access import resolve_media_user, serve_protected_file, signed_media_url
from .upload_validation import validate_receipt
from rest_framework.exceptions import ValidationError as DRFValidationError
from .serializers import BookSerializer, CouponSerializer

logger = logging.getLogger(__name__)
User = get_user_model()


# Admin check based on CustomUser.role (DRF's IsAdminUser checks is_staff instead).
IsRoleAdmin = IsAdmin

# ─── Helpers ──────────────────────────────────────────────────────────────────

def _gen_reference() -> str:
    """Short, unguessable order reference shown to the buyer, e.g. RA-7Q2K9XM4."""
    chars = string.ascii_uppercase + string.digits
    return "RA-" + "".join(secrets.choice(chars) for _ in range(8))


def _resolve_item(item_type, item_id):
    """Purchasable item or None. Only published (approved) courses can be bought."""
    try:
        item_id = int(item_id)
    except (TypeError, ValueError):
        return None
    if item_type == "course":
        return Training.objects.filter(id=item_id, status=Training.STATUS_APPROVED).first()
    if item_type == "book":
        return Book.objects.filter(id=item_id).first()
    return None


def _already_owned(user, item_type, item) -> bool:
    if item_type == "course":
        return Enrollment.objects.filter(student=user, course=item, is_approved=True).exists()
    return BookPurchase.objects.filter(user=user, book=item).exists()


def _clean(value, max_len):
    return str(value or "").strip()[:max_len]


def _receipt_url(request, payment):
    if not payment.receipt:
        return None
    return signed_media_url(request, f"/api/payment/orders/{payment.id}/receipt/", request.user, "receipt", payment.id)


def _settings_payload(ps):
    return {
        "configured": ps.is_configured,
        "holder_name": ps.holder_name,
        "ccp_account": ps.ccp_account,
        "ccp_key": ps.ccp_key,
        "rip": ps.rip,
        "instructions": ps.instructions,
    }


# ─── CCP / BaridiMob details ──────────────────────────────────────────────────

@api_view(["GET", "PATCH"])
@permission_classes([permissions.AllowAny])
def ccp_details(request):
    """GET (public): where to send the transfer. PATCH (admin): update the details."""
    ps = PaymentSettings.load()
    if request.method == "GET":
        return Response(_settings_payload(ps))
    if not is_admin(request.user):
        return Response({"detail": "Admin only."}, status=403)
    limits = {"holder_name": 120, "ccp_account": 20, "ccp_key": 4, "rip": 30, "instructions": 2000}
    changed = {}
    for field, max_len in limits.items():
        if field in request.data:
            value = _clean(request.data.get(field), max_len)
            if field in ("ccp_account", "ccp_key", "rip") and value and not value.isdigit():
                return Response({field: ["Chiffres uniquement."]}, status=400)
            setattr(ps, field, value)
            changed[field] = value
    ps.save()
    audit(request, "payment_settings.update", ps, **changed)
    return Response(_settings_payload(ps))


# ─── Orders (buyer side) ──────────────────────────────────────────────────────

@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([PaymentThrottle])
def create_order(request):
    """
    Multipart body: item_type ("course"), item_id, receipt (photo or PDF of the
    CCP / BaridiMob transfer), coupon_code (optional), payer_note (optional).
    The amount is always computed on the server. The order waits for review.
    """
    item_type = request.data.get("item_type") or "course"
    if item_type != "course":
        return Response({"error": "Seules les formations peuvent être commandées."}, status=400)
    item = _resolve_item(item_type, request.data.get("item_id"))
    if item is None:
        return Response({"error": "Formation introuvable."}, status=404)
    if _already_owned(request.user, item_type, item):
        return Response({"error": "Vous avez déjà accès à cette formation."}, status=400)
    if Payment.objects.filter(user=request.user, item_type=item_type, item_id=item.id, status=Payment.PENDING).exists():
        return Response({"error": "Une commande pour cette formation est déjà en cours de vérification."}, status=409)
    if not PaymentSettings.load().is_configured:
        return Response({"error": "Le paiement n'est pas encore ouvert. Réessayez plus tard."}, status=503)

    coupon = None
    coupon_code = _clean(request.data.get("coupon_code"), 50).upper()
    if coupon_code:
        coupon = Coupon.objects.filter(code__iexact=coupon_code).first()
        if not coupon:
            return Response({"error": "Code coupon invalide."}, status=400)
        valid, reason = coupon.is_valid(item_type)
        if not valid:
            return Response({"error": reason}, status=400)

    try:
        receipt = validate_receipt(request.FILES.get("receipt"))
    except DRFValidationError as exc:
        return Response({"receipt": exc.detail}, status=400)

    reference = _gen_reference()
    while Payment.objects.filter(redirection_tag=reference).exists():
        reference = _gen_reference()

    payment = Payment.objects.create(
        user=request.user,
        item_type=item_type,
        item_id=item.id,
        method=Payment.METHOD_CCP,
        redirection_tag=reference,
        amount=compute_price(item, coupon),
        coupon=coupon,
        payer_note=_clean(request.data.get("payer_note"), 255),
        receipt=receipt,
    )
    audit(request, "order.create", payment, amount=str(payment.amount), course_id=item.id)
    return Response({
        "id": payment.id,
        "reference": payment.redirection_tag,
        "amount": str(payment.amount),
        "status": payment.status,
    }, status=201)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def order_receipt(request, pk):
    """The receipt file, for its buyer and for reviewers (signed link or auth header)."""
    payment = Payment.objects.filter(pk=pk).select_related("user").first()
    if payment is None or not payment.receipt:
        return Response({"error": "Reçu introuvable."}, status=404)
    user = resolve_media_user(request, "receipt", payment.id)
    if user is None:
        return Response({"error": "Lien expiré ou invalide. Rechargez la page."}, status=401)
    if not (payment.user_id == user.id or is_payment_reviewer(user)):
        return Response({"error": "Accès refusé."}, status=403)
    return serve_protected_file(request, payment.receipt, disposition="inline",
                                filename=f"recu-{payment.redirection_tag or payment.id}{os.path.splitext(payment.receipt.name)[1]}")


# ─── Orders (review side: admin + manager) ────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsPaymentReviewer])
def review_orders(request):
    """?status=pending (default) | paid | rejected | all. Newest first, 200 max."""
    status_param = request.GET.get("status", Payment.PENDING)
    qs = (Payment.objects.filter(method=Payment.METHOD_CCP)
          .select_related("user", "reviewed_by", "coupon").order_by("-created_at"))
    if status_param != "all":
        if status_param not in dict(Payment.STATUS_CHOICES):
            return Response({"error": "Statut invalide."}, status=400)
        qs = qs.filter(status=status_param)
    payments = list(qs[:200])
    titles = dict(Training.objects.filter(id__in={p.item_id for p in payments}).values_list("id", "title"))
    return Response([
        {
            "id": p.id,
            "reference": p.redirection_tag or "",
            "student": {
                "id": p.user_id,
                "name": p.user.full_name or p.user.username,
                "email": p.user.email,
                "phone": p.user.phone,
            },
            "course_id": p.item_id,
            "course_title": titles.get(p.item_id, ""),
            "amount": str(p.amount),
            "coupon_code": p.coupon.code if p.coupon else "",
            "payer_note": p.payer_note,
            "status": p.status,
            "rejection_reason": p.rejection_reason,
            "receipt_url": _receipt_url(request, p),
            "created_at": p.created_at.isoformat(),
            "reviewed_by": (p.reviewed_by.full_name or p.reviewed_by.username) if p.reviewed_by else "",
            "reviewed_at": p.reviewed_at.isoformat() if p.reviewed_at else None,
        }
        for p in payments
    ])


@api_view(["POST"])
@permission_classes([IsPaymentReviewer])
def approve_order(request, pk):
    """Receipt checked: mark the order paid, open the course, count the coupon. Idempotent."""
    with transaction.atomic():
        payment = Payment.objects.select_for_update().filter(pk=pk, method=Payment.METHOD_CCP).first()
        if payment is None:
            return Response({"error": "Commande introuvable."}, status=404)
        if payment.status == Payment.PAID:
            return Response({"status": payment.status})
        if payment.status != Payment.PENDING:
            return Response({"error": "Seule une commande en attente peut être validée."}, status=409)
        payment.status = Payment.PAID
        payment.reviewed_by = request.user
        payment.reviewed_at = timezone.now()
        payment.rejection_reason = ""
        payment.save(update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason", "updated_at"])
        _grant_access(payment)
        if payment.coupon_id:
            Coupon.objects.filter(pk=payment.coupon_id).update(used_count=F("used_count") + 1)
    audit(request, "order.approve", payment, amount=str(payment.amount), student_id=payment.user_id)
    return Response({"status": payment.status})


@api_view(["POST"])
@permission_classes([IsPaymentReviewer])
def reject_order(request, pk):
    """Receipt doesn't match: refuse with a reason the buyer will see."""
    reason = _clean(request.data.get("reason"), 500)
    if not reason:
        return Response({"error": "Indiquez la raison du refus."}, status=400)
    with transaction.atomic():
        payment = Payment.objects.select_for_update().filter(pk=pk, method=Payment.METHOD_CCP).first()
        if payment is None:
            return Response({"error": "Commande introuvable."}, status=404)
        if payment.status != Payment.PENDING:
            return Response({"error": "Seule une commande en attente peut être refusée."}, status=409)
        payment.status = Payment.REJECTED
        payment.rejection_reason = reason
        payment.reviewed_by = request.user
        payment.reviewed_at = timezone.now()
        payment.save(update_fields=["status", "rejection_reason", "reviewed_by", "reviewed_at", "updated_at"])
    audit(request, "order.reject", payment, reason=reason, student_id=payment.user_id)
    return Response({"status": payment.status})


def _grant_access(payment: Payment):
    """Grant course enrollment or book access based on a PAID payment record.
    Runs inside approve_order's transaction: any error rolls the payment back to pending."""
    user = payment.user
    if payment.item_type == Payment.TYPE_COURSE:
        Enrollment.objects.update_or_create(student=user, course_id=payment.item_id, defaults={"is_approved": True})
        logger.info("Enrollment approved: user=%s course=%s payment=%s", user.id, payment.item_id, payment.id)
        teacher_id = Training.objects.filter(id=payment.item_id).values_list("teacher_id", flat=True).first()
        if teacher_id and teacher_id != user.id:
            Conversation.objects.get_or_create(student=user, teacher_id=teacher_id)
    elif payment.item_type == Payment.TYPE_BOOK:
        BookPurchase.objects.get_or_create(user=user, book_id=payment.item_id)
        logger.info("Book purchase recorded: user=%s book=%s payment=%s", user.id, payment.item_id, payment.id)


# ─── My Purchased Books ────────────────────────────────────────────────────────
@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def my_purchased_books(request):
    """Returns all books purchased by the authenticated user."""
    purchases = BookPurchase.objects.filter(user=request.user).select_related("book")
    books = [p.book for p in purchases]
    return Response(BookSerializer(books, many=True, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def my_payments(request):
    """The student's own purchase history: what, how much, when, and its status."""
    payments = list(Payment.objects.filter(user=request.user).order_by("-created_at")[:100])
    course_ids = {p.item_id for p in payments if p.item_type == Payment.TYPE_COURSE}
    titles = dict(Training.objects.filter(id__in=course_ids).values_list("id", "title"))
    return Response([
        {
            "id": p.id,
            "item_type": p.item_type,
            "item_id": p.item_id,
            "title": titles.get(p.item_id, "") if p.item_type == Payment.TYPE_COURSE else "",
            "amount": str(p.amount),
            "status": p.status,
            "reference": p.redirection_tag or "",
            "method": p.method,
            "rejection_reason": p.rejection_reason,
            "receipt_url": _receipt_url(request, p),
            "created_at": p.created_at.isoformat(),
        }
        for p in payments
    ])


# ─── Admin – All Payments ──────────────────────────────────────────────────────

def _parse_payment_filters(request):
    """Shared date-range + status filter parsing for admin_payments and the export views.

    Query params (all optional):
      status:    exact Payment.status value (e.g. 'paid'). Omitted = no status filter
                 (preserves existing behavior for callers that expect every payment).
      date_from: 'YYYY-MM-DD', inclusive start of day.
      date_to:   'YYYY-MM-DD', inclusive end of day.
    """
    qs = Payment.objects.select_related("user").order_by("-created_at")

    status_param = request.GET.get("status")
    if status_param:
        qs = qs.filter(status=status_param)

    date_from = request.GET.get("date_from")
    if date_from:
        d = parse_date(date_from)
        if d:
            qs = qs.filter(created_at__gte=timezone.make_aware(datetime.combine(d, time.min)))

    date_to = request.GET.get("date_to")
    if date_to:
        d = parse_date(date_to)
        if d:
            qs = qs.filter(created_at__lte=timezone.make_aware(datetime.combine(d, time.max)))

    return qs


def _resolve_item_titles(payments):
    """Batch-resolve item_id+item_type -> title for a list/queryset of Payment rows (no N+1).

    Payment.item_id is a plain IntegerField (not a FK), so titles can't be select_related.
    """
    course_ids = [p.item_id for p in payments if p.item_type == Payment.TYPE_COURSE]
    book_ids = [p.item_id for p in payments if p.item_type == Payment.TYPE_BOOK]
    courses = dict(Training.objects.filter(id__in=course_ids).values_list("id", "title"))
    books = dict(Book.objects.filter(id__in=book_ids).values_list("id", "title"))

    def title_for(p):
        if p.item_type == Payment.TYPE_COURSE:
            return courses.get(p.item_id, f"Formation #{p.item_id}")
        if p.item_type == Payment.TYPE_BOOK:
            return books.get(p.item_id, f"Livre #{p.item_id}")
        return f"#{p.item_id}"

    return title_for


@api_view(["GET"])
@permission_classes([IsRoleAdmin])
def admin_payments(request):
    """Returns Payment records, admin only.

    Query params: status (optional, omit for all), date_from, date_to (YYYY-MM-DD).
    """
    payments = _parse_payment_filters(request)
    data = [
        {
            "id": p.id,
            "user": p.user_id,
            "user_username": p.user.username if p.user else "",
            "item_type": p.item_type,
            "item_id": p.item_id,
            "redirection_tag": p.redirection_tag,
            "paypart_invitation_uuid": p.paypart_invitation_uuid,
            "status": p.status,
            "amount": str(p.amount),
            "delivery_wilaya": p.delivery_wilaya,
            "created_at": p.created_at.isoformat(),
        }
        for p in payments
    ]
    return Response(data)


def _xls_safe(value):
    """Stop spreadsheet formula injection: user-controlled text starting with
    = + - @ (or tab/CR) would be executed as a formula by Excel/LibreOffice."""
    text = str(value or "")
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@api_view(["GET"])
@permission_classes([IsRoleAdmin])
def export_payments_excel(request):
    """Exports the filtered payments (see _parse_payment_filters) as an .xlsx file. Admin only."""
    payments = list(_parse_payment_filters(request))
    title_for = _resolve_item_titles(payments)

    wb = Workbook()
    ws = wb.active
    ws.title = "Paiements"
    headers = ["Utilisateur", "Article", "Type", "Montant (DZD)", "Statut", "Date"]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)
    for p in payments:
        ws.append([
            _xls_safe(p.user.username if p.user else ""),
            _xls_safe(title_for(p)),
            "Formation" if p.item_type == Payment.TYPE_COURSE else "Livre",
            float(p.amount),
            p.status,
            p.created_at.strftime("%Y-%m-%d %H:%M"),
        ])

    response = HttpResponse(
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    response["Content-Disposition"] = 'attachment; filename="paiements.xlsx"'
    wb.save(response)
    return response


@api_view(["GET"])
@permission_classes([IsRoleAdmin])
def export_payments_pdf(request):
    """Exports the filtered payments (see _parse_payment_filters) as a .pdf file. Admin only."""
    payments = list(_parse_payment_filters(request))
    title_for = _resolve_item_titles(payments)

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4))
    data = [["Utilisateur", "Article", "Type", "Montant (DZD)", "Statut", "Date"]]
    total = 0.0
    for p in payments:
        amount = float(p.amount)
        total += amount
        data.append([
            p.user.username if p.user else "",
            title_for(p),
            "Formation" if p.item_type == Payment.TYPE_COURSE else "Livre",
            f"{amount:,.2f}",
            p.status,
            p.created_at.strftime("%Y-%m-%d"),
        ])
    data.append(["", "", "", f"Total: {total:,.2f} DZD", "", ""])

    table = Table(data, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a335c")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -2), 0.5, colors.grey),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
    ]))
    doc.build([table])
    buffer.seek(0)

    response = HttpResponse(buffer, content_type="application/pdf")
    response["Content-Disposition"] = 'attachment; filename="paiements.pdf"'
    return response


# ─── Admin – Detailed Stats ────────────────────────────────────────────────────
@api_view(["GET"])
@permission_classes([IsRoleAdmin])
def admin_detailed_stats(request):
    """Aggregate analytics for the admin stats page. Admin only."""

    # Revenue by month (paid only)
    revenue_by_month = (
        Payment.objects.filter(status=Payment.PAID)
        .annotate(month=TruncMonth("created_at"))
        .values("month")
        .annotate(total=Sum("amount"))
        .order_by("month")
    )

    # Signups by month (excluding admin accounts)
    signups_by_month = (
        User.objects.exclude(role="admin")
        .annotate(month=TruncMonth("date_joined"))
        .values("month")
        .annotate(total=Count("id"))
        .order_by("month")
    )

    # Top-selling courses: approved-enrollment count + revenue
    course_sales = list(
        Training.objects
        .annotate(sales_count=Count("enrollments", filter=Q(enrollments__is_approved=True)))
        .order_by("-sales_count")[:10]
        .values("id", "title", "sales_count")
    )
    course_ids = [c["id"] for c in course_sales]
    course_revenue_map = {
        r["item_id"]: float(r["revenue"])
        for r in Payment.objects.filter(
            status=Payment.PAID, item_type=Payment.TYPE_COURSE, item_id__in=course_ids
        ).values("item_id").annotate(revenue=Sum("amount"))
    }
    for c in course_sales:
        c["revenue"] = course_revenue_map.get(c["id"], 0.0)

    # Top-selling books: purchase count + revenue
    book_sales = list(
        Book.objects.annotate(sales_count=Count("purchases"))
        .order_by("-sales_count")[:10]
        .values("id", "title", "sales_count")
    )
    book_ids = [b["id"] for b in book_sales]
    book_revenue_map = {
        r["item_id"]: float(r["revenue"])
        for r in Payment.objects.filter(
            status=Payment.PAID, item_type=Payment.TYPE_BOOK, item_id__in=book_ids
        ).values("item_id").annotate(revenue=Sum("amount"))
    }
    for b in book_sales:
        b["revenue"] = book_revenue_map.get(b["id"], 0.0)

    # Top students by total paid spend
    top_students_rows = (
        Payment.objects.filter(status=Payment.PAID)
        .values("user_id", "user__username", "user__full_name")
        .annotate(total_spent=Sum("amount"), orders=Count("id"))
        .order_by("-total_spent")[:10]
    )
    top_students = [
        {
            "user_id": r["user_id"],
            "name": r["user__full_name"] or r["user__username"],
            "total_spent": float(r["total_spent"]),
            "orders": r["orders"],
        }
        for r in top_students_rows
    ]

    # Revenue split by item type (course vs book)
    revenue_by_type = list(
        Payment.objects.filter(status=Payment.PAID)
        .exclude(item_type=Payment.TYPE_CONVERSATION)
        .values("item_type")
        .annotate(total=Sum("amount"))
    )

    # Paid-vs-attempted conversion rate (excluding canceled attempts from the denominator)
    paid_count = Payment.objects.filter(status=Payment.PAID).count()
    attempted_count = Payment.objects.exclude(status=Payment.CANCELED).count()
    conversion_rate = round((paid_count / attempted_count) * 100, 1) if attempted_count else 0

    # Average order value
    total_paid_revenue = Payment.objects.filter(status=Payment.PAID).aggregate(s=Sum("amount"))["s"] or 0
    avg_order_value = round(float(total_paid_revenue) / paid_count, 2) if paid_count else 0

    # Signups this month vs last month
    now = timezone.now()
    this_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_month_end = this_month_start - timedelta(seconds=1)
    last_month_start = last_month_end.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    signups_this_month = User.objects.exclude(role="admin").filter(date_joined__gte=this_month_start).count()
    signups_last_month = User.objects.exclude(role="admin").filter(
        date_joined__gte=last_month_start, date_joined__lte=last_month_end
    ).count()
    signup_growth_pct = (
        round(((signups_this_month - signups_last_month) / signups_last_month) * 100, 1)
        if signups_last_month else None
    )

    # Top-earning teachers (Payment.item_id isn't a FK, so join via a two-step lookup)
    paid_course_payments = (
        Payment.objects.filter(status=Payment.PAID, item_type=Payment.TYPE_COURSE)
        .values("item_id").annotate(revenue=Sum("amount"))
    )
    course_teacher_map = dict(Training.objects.values_list("id", "teacher_id"))
    teacher_revenue = {}
    for row in paid_course_payments:
        tid = course_teacher_map.get(row["item_id"])
        if tid:
            teacher_revenue[tid] = teacher_revenue.get(tid, 0.0) + float(row["revenue"])
    teacher_names = dict(User.objects.filter(id__in=teacher_revenue.keys()).values_list("id", "full_name"))
    top_teachers = sorted(
        [
            {"teacher_id": tid, "name": teacher_names.get(tid) or f"#{tid}", "revenue": rev}
            for tid, rev in teacher_revenue.items()
        ],
        key=lambda x: -x["revenue"],
    )[:10]

    return Response({
        "revenue_by_month": [{"month": r["month"].strftime("%Y-%m"), "total": float(r["total"])} for r in revenue_by_month],
        "signups_by_month": [{"month": r["month"].strftime("%Y-%m"), "total": r["total"]} for r in signups_by_month],
        "top_courses": course_sales,
        "top_books": book_sales,
        "top_students": top_students,
        "revenue_by_type": [{"item_type": r["item_type"], "total": float(r["total"])} for r in revenue_by_type],
        "conversion_rate": conversion_rate,
        "avg_order_value": avg_order_value,
        "signups_this_month": signups_this_month,
        "signup_growth_pct": signup_growth_pct,
        "top_teachers": top_teachers,
    })


# ─── Validate Coupon ───────────────────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([CouponThrottle])
def validate_coupon(request):
    """
    Body: { "coupon_code": "ABC10", "item_type": "course"|"book", "item_id": 12 }
    Returns coupon details + the final price, computed on the server exactly as
    initiate_payment will charge it. (`original_price` from the client is ignored
    when item_id is given; it is kept only for older clients.)
    """
    code      = _clean(request.data.get("coupon_code"), 50).upper()
    item_type = request.data.get("item_type", "")
    item_type = item_type if item_type in ("course", "book") else None

    if not code:
        return Response({"error": "Code requis."}, status=400)

    coupon = Coupon.objects.filter(code__iexact=code).first()
    if not coupon:
        return Response({"error": "Code coupon invalide."}, status=400)

    valid, reason = coupon.is_valid(item_type)
    if not valid:
        return Response({"error": reason}, status=400)

    item = _resolve_item(item_type, request.data.get("item_id")) if item_type else None
    if item is not None:
        orig_price = float(compute_price(item))
        discounted = float(compute_price(item, coupon))
    else:
        try:
            orig_price = max(0.0, float(request.data.get("original_price", 0) or 0))
        except (TypeError, ValueError):
            orig_price = 0.0
        discounted = round(orig_price * (1 - coupon.discount_percent / 100), 2)
    return Response({
        "coupon_code":      coupon.code,
        "discount_percent": coupon.discount_percent,
        "description":      coupon.description,
        "original_price":   orig_price,
        "discounted_price": discounted,
        "savings":          round(orig_price - discounted, 2),
    })


# ─── Admin Coupon CRUD ─────────────────────────────────────────────────────────
@api_view(["GET", "POST"])
@permission_classes([IsRoleAdmin])
def coupon_list_create(request):
    if request.method == "GET":
        return Response(CouponSerializer(Coupon.objects.all(), many=True).data)
    serializer = CouponSerializer(data=request.data)
    if serializer.is_valid():
        coupon = serializer.save()
        audit(request, 'coupon.create', coupon, code=coupon.code, discount=coupon.discount_percent)
        return Response(serializer.data, status=201)
    return Response(serializer.errors, status=400)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsRoleAdmin])
def coupon_detail(request, pk):
    try:
        coupon = Coupon.objects.get(pk=pk)
    except Coupon.DoesNotExist:
        return Response({"error": "Coupon introuvable."}, status=404)

    if request.method == "GET":
        return Response(CouponSerializer(coupon).data)
    if request.method == "PATCH":
        s = CouponSerializer(coupon, data=request.data, partial=True)
        if s.is_valid():
            s.save()
            audit(request, 'coupon.update', coupon, code=coupon.code, discount=coupon.discount_percent, active=coupon.is_active)
            return Response(s.data)
        return Response(s.errors, status=400)
    audit(request, 'coupon.delete', coupon, code=coupon.code)
    coupon.delete()
    return Response(status=204)
