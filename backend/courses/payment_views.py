"""
Paypart payment views:

POST /api/payment/initiate/          – Create Paypart invitation + return redirect URL
POST /api/payment/verify/            – Verify payment by redirectionTag (poll check_transaction)
GET  /api/payment/my-books/          – List books purchased by authenticated user
GET  /api/payment/admin-payments/    – All payments (admin only)
POST /api/payment/validate-coupon/   – Validate a coupon code
GET  /api/payment/coupons/           – List coupons (admin)
POST /api/payment/coupons/          – Create coupon (admin)
PATCH/DELETE /api/payment/coupons/<id>/  – Update / delete coupon (admin)
"""
import json
import logging
import secrets
import string
import base64
import http.client
import urllib.parse
from io import BytesIO
from datetime import datetime, time, timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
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

from .models import Training, Book, Payment, BookPurchase, Enrollment, Coupon, Conversation
from .audit import audit
from .pricing import PAYPART_MAX_PRICE, PAYPART_MIN_PRICE, compute_price
from .permissions import IsAdmin
from .throttles import CouponThrottle, PaymentThrottle, PaymentVerifyThrottle
from .serializers import BookSerializer, CouponSerializer

logger = logging.getLogger(__name__)
User = get_user_model()


# Admin check based on CustomUser.role (DRF's IsAdminUser checks is_staff instead).
IsRoleAdmin = IsAdmin

PAYPART_TOKEN = getattr(settings, "PAYPART_TOKEN", "")
PAYPART_HOST  = "api.paypart.dz"
FRONTEND_URL  = getattr(settings, "FRONTEND_URL", "http://localhost:5173")


# ─── Helpers ──────────────────────────────────────────────────────────────────

# Transaction states Paypart reports for a cancelled / refunded transaction.
PAYPART_CANCEL_STATES = {
    "canceled", "payed-buyer-cancel-early", "payed-buyer-cancel-mid",
    "payed-buyer-cancel-late", "payed-seller-cancel", "payed-reimbursed",
}


def _gen_tag() -> str:
    """Unguessable redirectionTag (CSPRNG, 16 chars [A-Z0-9])."""
    chars = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(chars) for _ in range(16))


def _paypart_create_invitation(product: str, description: str, price) -> dict | None:
    """Create a Paypart product invitation. Returns the response dict or None on error."""
    price_int = int(max(PAYPART_MIN_PRICE, min(PAYPART_MAX_PRICE, int(price))))

    # Minimal valid base64 SVG as placeholder image
    placeholder_svg = (
        "<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'>"
        "<rect width='100' height='100' fill='%234F46E5'/></svg>"
    )
    img_b64 = base64.b64encode(placeholder_svg.encode()).decode()

    payload = json.dumps({
        "product": product[:80],
        "description": (description or product)[:255],
        "price": price_int,
        "weightKg": 1,
        "deliveryServices": [],
        "invitationType": "digital-product",
        "image": img_b64,
    })
    headers = {
        "Content-Type": "application/json",
        "Authorization": PAYPART_TOKEN,
    }
    try:
        conn = http.client.HTTPSConnection(PAYPART_HOST, timeout=15)
        conn.request("POST", "/api/seller/api/invitation", payload, headers)
        resp = conn.getresponse()
        body = resp.read().decode("utf-8")
        conn.close()
        data = json.loads(body)
        logger.info("Paypart invitation response: %s", data)
        return data
    except Exception as e:
        logger.error("Paypart invitation error: %s", e)
        return None


def _paypart_check_transaction(redirection_tag: str) -> dict | None:
    """Poll Paypart for the current transaction status. Returns the response dict or None."""
    encoded = urllib.parse.urlencode({"redirectionTag": redirection_tag})
    headers = {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": PAYPART_TOKEN,
    }
    try:
        conn = http.client.HTTPSConnection(PAYPART_HOST, timeout=15)
        conn.request("POST", "/api/seller/api/check_transaction", encoded, headers)
        resp = conn.getresponse()
        body = resp.read().decode("utf-8")
        conn.close()
        data = json.loads(body)
        logger.info("Paypart check_transaction (%s): %s", redirection_tag, data)
        return data
    except Exception as e:
        logger.error("Paypart check_transaction error: %s", e)
        return None


_FREE_TEXT_KEYS = ("remark", "note", "message", "comment", "description", "address", "place")


def _collect_invitation_uuids(node, path=()):
    """Every string found under a key path mentioning 'invitation' whose leaf
    key is a uuid/id (e.g. transaction.invitationUuid, invitation.uuid).
    Buyer-controlled free-text fields (buyerRemark, …) are never inspected, so
    a buyer can't echo our invitation UUID back to fake a match."""
    found = set()
    if isinstance(node, dict):
        for key, value in node.items():
            k = str(key).lower()
            if any(t in k for t in _FREE_TEXT_KEYS):
                continue
            new_path = path + (k,)
            if isinstance(value, (dict, list)):
                found |= _collect_invitation_uuids(value, new_path)
            elif isinstance(value, str) and any("invitation" in p for p in new_path) and (
                k.endswith("uuid") or k in ("id", "invitation")
            ):
                found.add(value.strip())
    elif isinstance(node, list):
        for item in node:
            found |= _collect_invitation_uuids(item, path)
    return found


def _transaction_matches_payment(payment, result: dict) -> tuple[bool | None, str]:
    """Bind Paypart's 'payed' answer to *this* payment's invitation.

    Without this check a buyer can open our checkout URL, swap the
    InvitationUuid for a cheap item's invitation, pay that, and still get the
    expensive item (Paypart is only asked "is this redirectionTag paid?").

    Returns (True, reason) when the invitation matches, (False, reason) on a
    definite mismatch, (None, reason) when Paypart's response doesn't say which
    invitation was paid.
    """
    uuids = _collect_invitation_uuids(result)
    if not uuids:
        return None, "no invitation uuid in Paypart response"
    if payment.paypart_invitation_uuid and payment.paypart_invitation_uuid in uuids:
        return True, "invitation uuid matches"
    return False, f"invitation mismatch: expected {payment.paypart_invitation_uuid}, got {sorted(uuids)}"


def _build_paypart_url(invitation_uuid: str, redirection_tag: str, buyer_remark: str = "") -> str:
    """Build the full Paypart redirect URL."""
    base = "https://paypart.dz/app/auth"
    success = f"{FRONTEND_URL}/payment/success/{redirection_tag}"
    fail    = f"{FRONTEND_URL}/payment/failed/{redirection_tag}"
    params = {
        "next": "newTransaction",
        "InvitationUuid": invitation_uuid,
        "sellerDelivery": "true",
        "pickFromStore": "true",
        "deliveryWilaya": "16",
        "deliveryCommune": "",
        "deliveryPlace": "",
        "buyerRemark": buyer_remark[:200],
        "successUrl": success,
        "failUrl": fail,
        "redirectionTag": redirection_tag,
    }
    return base + "?" + urllib.parse.urlencode(params)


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


# ─── Initiate Payment ─────────────────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([PaymentThrottle])
def initiate_payment(request):
    """
    Body: { "item_type": "course"|"book", "item_id": <int>, "wilaya", "commune",
            "place", "buyer_remark" (optional), "coupon_code" (optional) }
    Returns: { "redirect_url": "https://paypart.dz/...", "redirection_tag": "..." }
    The price is always computed on the server.
    """
    item_type    = request.data.get("item_type")
    wilaya       = _clean(request.data.get("wilaya"), 100)
    commune      = _clean(request.data.get("commune"), 100)
    place        = _clean(request.data.get("place"), 255)
    buyer_remark = _clean(request.data.get("buyer_remark"), 200)

    if item_type not in ("course", "book") or not request.data.get("item_id"):
        return Response({"error": "item_type et item_id sont requis."}, status=400)

    item = _resolve_item(item_type, request.data.get("item_id"))
    if item is None:
        return Response({"error": "Article introuvable."}, status=404)
    if _already_owned(request.user, item_type, item):
        return Response({"error": "Vous possédez déjà cet article."}, status=400)

    coupon = None
    coupon_code = _clean(request.data.get("coupon_code"), 50).upper()
    if coupon_code:
        coupon = Coupon.objects.filter(code__iexact=coupon_code).first()
        if not coupon:
            return Response({"error": "Code coupon invalide."}, status=400)
        valid, reason = coupon.is_valid(item_type)
        if not valid:
            return Response({"error": reason}, status=400)

    amount = compute_price(item, coupon)

    if not PAYPART_TOKEN:
        logger.error("PAYPART_TOKEN is not configured")
        return Response({"error": "Le paiement est temporairement indisponible."}, status=503)

    inv_result = _paypart_create_invitation(item.title, getattr(item, "description", item.title), amount)
    inv_key = "invitation" if "invitation" in (inv_result or {}) else "Invitation"
    if not inv_result or inv_key not in inv_result or not inv_result[inv_key].get("uuid"):
        logger.error("Paypart invitation failed: %s", inv_result)
        return Response({"error": "Impossible de créer le paiement. Veuillez réessayer."}, status=502)

    invitation_uuid = str(inv_result[inv_key]["uuid"])

    tag = _gen_tag()
    while Payment.objects.filter(redirection_tag=tag).exists():
        tag = _gen_tag()

    Payment.objects.create(
        user=request.user,
        item_type=item_type,
        item_id=item.id,
        paypart_invitation_uuid=invitation_uuid,
        redirection_tag=tag,
        amount=amount,
        coupon=coupon,
        delivery_wilaya=wilaya,
        delivery_commune=commune,
        delivery_place=place,
    )
    # The coupon use is counted only once the payment is confirmed (see verify_payment).

    redirect_url = _build_paypart_url(invitation_uuid=invitation_uuid, redirection_tag=tag, buyer_remark=buyer_remark)
    return Response({"redirect_url": redirect_url, "redirection_tag": tag})


# ─── Verify Payment ────────────────────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([PaymentVerifyThrottle])
def verify_payment(request):
    """
    Called from the PaymentSuccess page. Body: { "redirection_tag": "<tag>" }
    Polls Paypart's check_transaction and grants access only if the paid
    transaction is bound to this payment's own invitation.
    """
    tag = _clean(request.data.get("redirection_tag"), 50)
    if not tag:
        return Response({"error": "redirection_tag requis."}, status=400)

    payment = Payment.objects.filter(redirection_tag=tag, user=request.user).first()
    if payment is None:
        return Response({"error": "Paiement introuvable."}, status=404)
    if payment.status == Payment.PAID:
        return Response({"paid": True, "status": payment.status})

    result = _paypart_check_transaction(tag)
    if not isinstance(result, dict):
        return Response({"error": "Erreur de connexion Paypart."}, status=502)

    transaction_info = result.get("transaction") if isinstance(result.get("transaction"), dict) else {}
    tx_state = str(transaction_info.get("state", ""))
    is_paid = result.get("payed") in (True, "true", "True", 1)

    if not is_paid:
        if tx_state in PAYPART_CANCEL_STATES and payment.status == Payment.PENDING:
            Payment.objects.filter(pk=payment.pk, status=Payment.PENDING).update(status=Payment.CANCELED)
            payment.status = Payment.CANCELED
        return Response({"paid": False, "status": payment.status, "paypart_state": tx_state})

    matches, reason = _transaction_matches_payment(payment, result)
    strict = getattr(settings, "PAYPART_STRICT_VERIFICATION", True)
    if matches is False or (matches is None and strict):
        logger.warning(
            "SECURITY payment verification refused: payment_id=%s user_id=%s tag=%s reason=%s response=%s",
            payment.id, request.user.id, tag, reason, result,
        )
        audit(request, 'payment.verification_refused', payment, reason=reason, tag=tag)
        if matches is False:
            Payment.objects.filter(pk=payment.pk, status=Payment.PENDING).update(status=Payment.FAILED)
        return Response({
            "paid": False, "status": "review",
            "error": "Le paiement n'a pas pu être vérifié automatiquement. Contactez le support avec votre référence.",
            "reference": tag,
        }, status=409)
    if matches is None:
        logger.warning("Paypart response has no invitation uuid; accepted (PAYPART_STRICT_VERIFICATION=False). tag=%s", tag)

    with transaction.atomic():
        locked = Payment.objects.select_for_update().get(pk=payment.pk)
        if locked.status != Payment.PAID:
            locked.status = Payment.PAID
            locked.save(update_fields=["status", "updated_at"])
            _grant_access(locked)
            if locked.coupon_id:
                Coupon.objects.filter(pk=locked.coupon_id).update(used_count=F("used_count") + 1)
    return Response({"paid": True, "status": "paid"})


def _grant_access(payment: Payment):
    """Grant course enrollment or book access based on a PAID payment record.
    Runs inside verify_payment's transaction: any error rolls the payment back to unpaid."""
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
