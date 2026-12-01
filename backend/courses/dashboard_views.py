"""GET /api/admin/dashboard/ – everything the admin overview shows, in one call."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .models import CourseComment, Enrollment, Message, Payment, Training, VideoLesson, VideoProgress
from .permissions import IsAdmin

User = get_user_model()


def _money(value):
    return float(value or 0)


def _pct_change(current, previous):
    if not previous:
        return None
    return round((current - previous) / previous * 100, 1)


def _display_name(u):
    return (u.full_name or "").strip() or u.username


@api_view(["GET"])
@permission_classes([IsAdmin])
def admin_dashboard(request):
    now = timezone.localtime()
    today = now.date()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    prev_month_start = (month_start - timedelta(days=1)).replace(day=1)
    thirty_days_ago = now - timedelta(days=30)

    paid = Payment.objects.filter(status=Payment.PAID)
    revenue_month = _money(paid.filter(created_at__gte=month_start).aggregate(s=Sum("amount"))["s"])
    revenue_prev = _money(paid.filter(created_at__gte=prev_month_start, created_at__lt=month_start)
                          .aggregate(s=Sum("amount"))["s"])
    revenue_total = _money(paid.aggregate(s=Sum("amount"))["s"])

    students = User.objects.filter(role="student", is_active=True)
    students_total = students.count()
    students_new = students.filter(date_joined__gte=thirty_days_ago).count()
    students_prev = students.filter(date_joined__gte=thirty_days_ago - timedelta(days=30),
                                    date_joined__lt=thirty_days_ago).count()

    enrolled = Enrollment.objects.filter(is_approved=True)
    enrolled_total = enrolled.values("student").distinct().count()

    # Completion: enrolled students who finished every published lesson of their course.
    lesson_counts = dict(VideoLesson.objects.filter(status="approved").values("course")
                         .annotate(n=Count("id")).values_list("course", "n"))
    done_counts = {
        (r["student"], r["video__course"]): r["n"]
        for r in VideoProgress.objects.filter(is_completed=True, video__status="approved")
        .values("student", "video__course").annotate(n=Count("id"))
    }
    finished = sum(
        1 for e in enrolled.values("student", "course")
        if lesson_counts.get(e["course"]) and done_counts.get((e["student"], e["course"]), 0) >= lesson_counts[e["course"]]
    )
    completion_rate = round(finished / enrolled.count() * 100) if enrolled.exists() else 0

    # Daily revenue and orders, last 30 days (every day present, zeros included).
    daily = {
        r["day"]: r
        for r in Payment.objects.filter(created_at__gte=thirty_days_ago)
        .annotate(day=TruncDate("created_at")).values("day")
        .annotate(revenue=Sum("amount", filter=Q(status=Payment.PAID)), orders=Count("id"))
    }
    revenue_daily = []
    for i in range(29, -1, -1):
        day = today - timedelta(days=i)
        row = daily.get(day, {})
        revenue_daily.append({"date": day.isoformat(), "revenue": _money(row.get("revenue")), "orders": row.get("orders", 0)})

    monthly = (paid.filter(created_at__gte=now - timedelta(days=365)).annotate(month=TruncMonth("created_at"))
               .values("month").annotate(revenue=Sum("amount"), orders=Count("id")).order_by("month"))
    revenue_monthly = [{"month": r["month"].strftime("%Y-%m"), "revenue": _money(r["revenue"]), "orders": r["orders"]}
                       for r in monthly]

    status_counts = dict(Payment.objects.values("status").annotate(n=Count("id")).values_list("status", "n"))

    # How far students get: completions per lesson of the main published course.
    course = (Training.objects.filter(status=Training.STATUS_APPROVED)
              .annotate(n=Count("enrollments", filter=Q(enrollments__is_approved=True))).order_by("-n", "id").first())
    lesson_funnel = []
    if course is not None:
        course_students = enrolled.filter(course=course).values("student")
        for lesson in course.videos.filter(status="approved").order_by("order", "id"):
            lesson_funnel.append({
                "id": lesson.id,
                "title": lesson.title,
                "completed": VideoProgress.objects.filter(video=lesson, is_completed=True,
                                                          student__in=course_students).count(),
            })

    titles = dict(Training.objects.values_list("id", "title"))
    recent_orders = [
        {
            "id": p.id,
            "reference": p.redirection_tag or "",
            "name": _display_name(p.user),
            "course_title": titles.get(p.item_id, ""),
            "amount": _money(p.amount),
            "status": p.status,
            "created_at": p.created_at.isoformat(),
        }
        for p in Payment.objects.select_related("user").order_by("-created_at")[:6]
    ]
    new_students = [
        {"id": u.id, "name": _display_name(u), "email": u.email, "date_joined": u.date_joined.isoformat()}
        for u in students.order_by("-date_joined")[:6]
    ]
    top_students = [
        {"id": r["user_id"], "name": r["user__full_name"] or r["user__username"],
         "total": _money(r["total"]), "orders": r["orders"]}
        for r in paid.values("user_id", "user__full_name", "user__username")
        .annotate(total=Sum("amount"), orders=Count("id")).order_by("-total")[:5]
    ]

    return Response({
        "kpis": {
            "revenue_month": revenue_month,
            "revenue_month_change": _pct_change(revenue_month, revenue_prev),
            "revenue_total": revenue_total,
            "students_total": students_total,
            "students_new_30d": students_new,
            "students_new_change": _pct_change(students_new, students_prev),
            "enrolled_total": enrolled_total,
            "completion_rate": completion_rate,
            "finished_total": finished,
            "pending_orders": status_counts.get(Payment.PENDING, 0),
            "unread_messages": Message.objects.filter(from_academy=False, is_read=False).count(),
            "unread_comments": CourseComment.objects.filter(is_read=False).exclude(user__role="admin").count(),
        },
        "revenue_daily": revenue_daily,
        "revenue_monthly": revenue_monthly,
        "orders_by_status": status_counts,
        "lesson_funnel": {"course_id": course.id if course else None,
                          "course_title": course.title if course else "",
                          "enrolled": enrolled.filter(course=course).count() if course else 0,
                          "lessons": lesson_funnel},
        "recent_orders": recent_orders,
        "new_students": new_students,
        "top_students": top_students,
    })
