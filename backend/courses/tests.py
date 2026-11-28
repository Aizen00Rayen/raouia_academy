"""Security regression tests for Phase 1 of docs/SECURITY_AND_DESIGN_PLAN.md.

Each test replays one of the attack paths that gave paid content away and
asserts it is now refused. Run: DEBUG=True python manage.py test
"""
import shutil
import tempfile
from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from users.models import CustomUser, TeacherProfile
from courses.media_access import make_media_token
from courses.models import (
    Book, BookPurchase, Complaint, Conversation, Coupon, CourseComment, Enrollment,
    Payment, PaymentSettings, Training, VideoLesson, VideoProgress,
)
from courses import payment_views

MEDIA = tempfile.mkdtemp(prefix="raouia-test-media-")
MP4_BYTES = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 64


def make_user(username, role="student", approved=True):
    return CustomUser.objects.create_user(
        username=username, email=f"{username}@example.com", password="x" * 12,
        role=role, is_approved=approved,
    )


@override_settings(MEDIA_ROOT=MEDIA, USE_X_ACCEL_REDIRECT=False)
class SecurityBase(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        self.admin = make_user("admin1", "admin")
        self.teacher = make_user("teacher1", "teacher")
        self.other_teacher = make_user("teacher2", "teacher")
        self.student = make_user("student1")
        self.other_student = make_user("student2")

        self.course = Training.objects.create(
            title="Paid course", description="d", price_dzd=Decimal("20000"),
            teacher=self.teacher, submitted_by=self.teacher, status=Training.STATUS_APPROVED,
        )
        self.other_course = Training.objects.create(
            title="Other course", description="d", price_dzd=Decimal("15000"),
            teacher=self.other_teacher, submitted_by=self.other_teacher, status=Training.STATUS_APPROVED,
        )
        self.draft = Training.objects.create(
            title="Secret draft", description="d", price_dzd=Decimal("9000"),
            teacher=self.other_teacher, submitted_by=self.other_teacher, status=Training.STATUS_PENDING,
        )
        self.video = VideoLesson.objects.create(
            course=self.course, title="Lesson 1", status="approved",
            video_file=SimpleUploadedFile("lesson.mp4", b"0123456789" * 100, content_type="video/mp4"),
        )
        self.book = Book.objects.create(
            title="Paid book", price_dzd=Decimal("3000"),
            book_file=SimpleUploadedFile("book.pdf", b"%PDF-1.4 secret", content_type="application/pdf"),
        )

    def client_for(self, user=None):
        c = APIClient()
        if user is not None:
            c.force_authenticate(user)
        return c


class PrivilegeEscalationTests(SecurityBase):
    def test_student_cannot_promote_self_to_admin(self):
        r = self.client_for(self.student).patch("/api/users/me/", {"role": "admin", "is_approved": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, "student")

    def test_student_cannot_change_email(self):
        self.client_for(self.student).patch("/api/users/me/", {"email": "victim@gmail.com"}, format="json")
        self.student.refresh_from_db()
        self.assertEqual(self.student.email, "student1@example.com")

    def test_profile_fields_still_editable(self):
        r = self.client_for(self.student).patch(
            "/api/users/me/", {"full_name": "Amina B", "certificate_name": "Amina B", "phone": "+213 555 12 34 56"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.student.refresh_from_db()
        self.assertEqual(self.student.full_name, "Amina B")

    def test_admin_only_user_endpoints(self):
        c = self.client_for(self.student)
        for url in ("/api/users/", "/api/users/pending/", "/api/stats/", f"/api/users/{self.teacher.id}/detail/",
                    "/api/admin/brand-requests/", "/api/payment/admin-payments/", "/api/payment/coupons/"):
            self.assertEqual(c.get(url).status_code, 403, url)

    def test_student_cannot_grant_enrollment(self):
        r = self.client_for(self.student).post(
            "/api/enrollments/grant/", {"student_id": self.student.id, "course_id": self.course.id}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertFalse(Enrollment.objects.filter(student=self.student).exists())


class DataLeakTests(SecurityBase):
    def test_enrollments_not_public(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        self.assertIn(self.client_for().get("/api/enrollments/").status_code, (401, 403))
        self.assertEqual(self.client_for(self.other_student).get("/api/enrollments/").status_code, 403)

    def test_student_cannot_self_enroll_or_approve(self):
        c = self.client_for(self.student)
        r = c.post("/api/enrollments/", {"course": self.course.id, "is_approved": True}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertFalse(Enrollment.objects.filter(student=self.student, is_approved=True).exists())

    def test_admin_can_approve_enrollment(self):
        e = Enrollment.objects.create(student=self.student, course=self.course, is_approved=False)
        r = self.client_for(self.admin).patch(f"/api/enrollments/{e.id}/", {"is_approved": True}, format="json")
        self.assertEqual(r.status_code, 200)
        e.refresh_from_db()
        self.assertTrue(e.is_approved)

    def test_public_teacher_page_shows_only_their_published_courses(self):
        r = self.client_for().get(f"/api/teachers/{self.other_teacher.id}/")
        titles = {c["title"] for c in r.data["courses"]}
        self.assertEqual(titles, {"Other course"})

    def test_drafts_not_listed_publicly(self):
        titles = {c["title"] for c in self.client_for().get("/api/courses/").data}
        self.assertNotIn("Secret draft", titles)
        self.assertEqual(self.client_for().get("/api/courses/?status=pending").data, [])


class TeacherOwnershipTests(SecurityBase):
    def test_teacher_cannot_edit_other_teachers_course(self):
        r = self.client_for(self.teacher).patch(f"/api/courses/{self.other_course.id}/", {"price_dzd": "0"}, format="json")
        self.assertEqual(r.status_code, 403)

    def test_teacher_cannot_self_approve_or_reassign(self):
        r = self.client_for(self.teacher).post(
            "/api/courses/", {"title": "New", "description": "d", "price_dzd": "5000", "status": "approved",
                              "teacher": self.other_teacher.id}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        course = Training.objects.get(title="New")
        self.assertEqual(course.status, Training.STATUS_PENDING)
        self.assertEqual(course.teacher_id, self.teacher.id)

        r = self.client_for(self.teacher).patch(
            f"/api/courses/{course.id}/", {"status": "approved", "admin_discount_percent": 90}, format="json")
        self.assertEqual(r.status_code, 200)
        course.refresh_from_db()
        self.assertEqual(course.status, Training.STATUS_PENDING)
        self.assertEqual(course.admin_discount_percent, 0)

    def test_teacher_can_edit_own_course(self):
        r = self.client_for(self.teacher).patch(f"/api/courses/{self.course.id}/", {"title": "Renamed"}, format="json")
        self.assertEqual(r.status_code, 200)

    def test_teacher_cannot_make_videos_free_preview(self):
        r = self.client_for(self.teacher).patch(f"/api/video-lessons/{self.video.id}/", {"is_free_preview": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.video.refresh_from_db()
        self.assertFalse(self.video.is_free_preview)
        r = self.client_for(self.teacher).post(f"/api/video-lessons/{self.video.id}/set_preview/")
        self.assertEqual(r.status_code, 403)

    def test_teacher_cannot_touch_other_teachers_videos(self):
        c = self.client_for(self.other_teacher)
        self.assertEqual(c.delete(f"/api/video-lessons/{self.video.id}/").status_code, 403)
        r = c.post("/api/video-lessons/reorder/", {"updates": [{"id": self.video.id, "order": 9}]}, format="json")
        self.assertEqual(r.status_code, 403)
        r = c.post("/api/video-lessons/", {"course": self.course.id, "title": "x",
                                           "video_file": SimpleUploadedFile("x.mp4", b"x")}, format="multipart")
        self.assertEqual(r.status_code, 400)

    def test_teacher_multipart_upload_cannot_set_admin_fields(self):
        r = self.client_for(self.teacher).post("/api/video-lessons/", {
            "course": self.course.id, "title": "Upload", "is_free_preview": "true", "status": "approved",
            "video_file": SimpleUploadedFile("up.mp4", MP4_BYTES, content_type="video/mp4"),
        }, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        v = VideoLesson.objects.get(title="Upload")
        self.assertEqual((v.is_free_preview, v.status), (False, "pending"))
        self.assertEqual(v.video_file.read(), MP4_BYTES)
        self.assertNotIn("up", v.video_file.name)  # random server-side name

    def test_student_cannot_write_courses_or_videos(self):
        c = self.client_for(self.student)
        self.assertEqual(c.post("/api/courses/", {"title": "x"}, format="json").status_code, 403)
        self.assertEqual(c.patch(f"/api/video-lessons/{self.video.id}/", {"title": "x"}, format="json").status_code, 403)


class ProtectedMediaTests(SecurityBase):
    def stream(self, query="", user=None):
        return self.client_for(user).get(f"/api/video-lessons/{self.video.id}/stream/{query}")

    def test_anonymous_cannot_stream(self):
        self.assertEqual(self.stream().status_code, 401)

    def test_non_enrolled_student_cannot_stream(self):
        self.assertEqual(self.stream(user=self.student).status_code, 403)
        token = make_media_token(self.student.id, "video", self.video.id)
        self.assertEqual(self.stream(f"?st={token}").status_code, 403)

    def test_jwt_query_param_no_longer_accepted(self):
        from rest_framework_simplejwt.tokens import AccessToken
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        self.assertEqual(self.stream(f"?token={AccessToken.for_user(self.student)}").status_code, 401)

    def test_enrolled_student_streams_with_signed_url_and_range(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        detail = self.client_for(self.student).get(f"/api/courses/{self.course.id}/").data
        url = detail["videos"][0]["stream_url"]
        self.assertIn("?st=", url)
        r = APIClient().get(url, HTTP_RANGE="bytes=0-9")
        self.assertEqual(r.status_code, 206)
        self.assertEqual(b"".join(r.streaming_content), b"0123456789")
        self.assertEqual(r["Cache-Control"], "private, no-store, max-age=0")

    def test_signed_url_is_bound_to_resource_and_user(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        other_video = VideoLesson.objects.create(course=self.other_course, title="o", status="approved",
                                                 video_file=SimpleUploadedFile("o.mp4", b"o"))
        token = make_media_token(self.student.id, "video", self.video.id)
        r = APIClient().get(f"/api/video-lessons/{other_video.id}/stream/?st={token}")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(APIClient().get(f"/api/video-lessons/{self.video.id}/stream/?st={token}x").status_code, 401)

    def test_expired_signed_url_rejected(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        token = make_media_token(self.student.id, "video", self.video.id)
        with mock.patch("courses.media_access.MEDIA_URL_MAX_AGE", -1):
            self.assertEqual(self.stream(f"?st={token}").status_code, 401)

    def test_bad_range_returns_416(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        r = self.client_for(self.student).get(f"/api/video-lessons/{self.video.id}/stream/", HTTP_RANGE="bytes=99999-")
        self.assertEqual(r.status_code, 416)

    @override_settings(USE_X_ACCEL_REDIRECT=True)
    def test_x_accel_redirect_in_production_mode(self):
        r = self.client_for(self.admin).get(f"/api/video-lessons/{self.video.id}/stream/")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r["X-Accel-Redirect"].startswith("/protected-media/course_videos/"))

    def test_book_download_requires_purchase(self):
        self.assertEqual(self.client_for(self.student).get(f"/api/books/{self.book.id}/download/").status_code, 403)
        self.assertIsNone(self.client_for(self.student).get(f"/api/books/{self.book.id}/").data["book_file"])
        BookPurchase.objects.create(user=self.student, book=self.book)
        url = self.client_for(self.student).get(f"/api/books/{self.book.id}/").data["book_file"]
        self.assertTrue(url.startswith("/api/") and "?st=" in url, url)
        r = APIClient().get(url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(b"".join(r.streaming_content), b"%PDF-1.4 secret")

    def test_progress_requires_enrollment(self):
        r = self.client_for(self.student).post("/api/video-progress/toggle/", {"video_id": self.video.id}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertFalse(VideoProgress.objects.exists())


class PaymentIntegrityTests(SecurityBase):
    """CCP / BaridiMob orders: the server sets the price, a reviewer opens access."""

    def setUp(self):
        super().setUp()
        PaymentSettings.objects.update_or_create(pk=1, defaults=dict(holder_name="Raouia", rip="00799999000000000000"))
        self.manager = make_user("manager1", "manager")

    def order(self, user, course_id, **extra):
        receipt = SimpleUploadedFile("recu.pdf", b"%PDF-1.4 receipt", content_type="application/pdf")
        return self.client_for(user).post("/api/payment/orders/", {
            "item_type": "course", "item_id": course_id, "receipt": receipt, **extra}, format="multipart")

    def test_price_includes_admin_discount(self):
        self.course.discount_percent = 10
        self.course.admin_discount_percent = 15
        self.course.save()
        r = self.order(self.student, self.course.id, amount="1")  # client amount is ignored
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Payment.objects.get().amount, Decimal("15000"))  # 20000 * 0.75

    def test_cannot_order_unpublished_course(self):
        self.assertEqual(self.order(self.student, self.draft.id).status_code, 404)

    def test_order_does_not_grant_access_until_approved(self):
        self.order(self.student, self.course.id)
        self.assertFalse(Enrollment.objects.filter(student=self.student, is_approved=True).exists())

    def test_reviewer_approval_grants_access_once_and_counts_coupon(self):
        coupon = Coupon.objects.create(code="TEN", discount_percent=10, valid_from=timezone.now() - timedelta(days=1),
                                       valid_until=timezone.now() + timedelta(days=1), max_uses=5)
        r = self.order(self.student, self.course.id, coupon_code="ten")
        self.assertEqual(r.status_code, 201, r.data)
        coupon.refresh_from_db()
        self.assertEqual(coupon.used_count, 0)  # not counted before review
        url = f"/api/payment/orders/{r.data['id']}/approve/"
        self.assertEqual(self.client_for(self.manager).post(url).data, {"status": "paid"})
        self.assertEqual(self.client_for(self.admin).post(url).status_code, 200)  # idempotent
        self.assertTrue(Enrollment.objects.get(student=self.student, course=self.course).is_approved)
        coupon.refresh_from_db()
        self.assertEqual(coupon.used_count, 1)
        payment = Payment.objects.get()
        self.assertEqual((payment.reviewed_by, payment.status), (self.manager, Payment.PAID))

    def test_students_and_teachers_cannot_review(self):
        r = self.order(self.student, self.course.id)
        for user in (self.student, self.other_student, self.teacher):
            c = self.client_for(user)
            self.assertEqual(c.post(f"/api/payment/orders/{r.data['id']}/approve/").status_code, 403)
            self.assertEqual(c.get("/api/payment/orders/review/").status_code, 403)
        self.assertFalse(Enrollment.objects.filter(student=self.student, is_approved=True).exists())

    def test_rejected_order_needs_reason_and_cannot_be_approved_later(self):
        r = self.order(self.student, self.course.id)
        c = self.client_for(self.manager)
        self.assertEqual(c.post(f"/api/payment/orders/{r.data['id']}/reject/", {}, format="json").status_code, 400)
        r2 = c.post(f"/api/payment/orders/{r.data['id']}/reject/", {"reason": "Montant incorrect"}, format="json")
        self.assertEqual(r2.data, {"status": "rejected"})
        self.assertEqual(c.post(f"/api/payment/orders/{r.data['id']}/approve/").status_code, 409)
        mine = self.client_for(self.student).get("/api/payment/my-payments/").data[0]
        self.assertEqual((mine["status"], mine["rejection_reason"]), ("rejected", "Montant incorrect"))

    def test_receipt_is_required_and_must_be_image_or_pdf(self):
        c = self.client_for(self.student)
        self.assertEqual(c.post("/api/payment/orders/", {"item_id": self.course.id}, format="multipart").status_code, 400)
        bad = SimpleUploadedFile("x.pdf", b"<script>", content_type="application/pdf")
        r = c.post("/api/payment/orders/", {"item_id": self.course.id, "receipt": bad}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertIn("receipt", r.data)

    def test_one_pending_order_per_course_and_not_when_owned(self):
        self.assertEqual(self.order(self.student, self.course.id).status_code, 201)
        self.assertEqual(self.order(self.student, self.course.id).status_code, 409)
        Enrollment.objects.create(student=self.other_student, course=self.course, is_approved=True)
        self.assertEqual(self.order(self.other_student, self.course.id).status_code, 400)

    def test_ordering_closed_until_ccp_details_are_set(self):
        PaymentSettings.objects.filter(pk=1).update(holder_name="", rip="", ccp_account="")
        self.assertEqual(self.order(self.student, self.course.id).status_code, 503)

    def test_receipt_visible_to_buyer_and_reviewers_only(self):
        r = self.order(self.student, self.course.id)
        url = f"/api/payment/orders/{r.data['id']}/receipt/"
        self.assertEqual(self.client_for(self.student).get(url).status_code, 200)
        self.assertEqual(self.client_for(self.manager).get(url).status_code, 200)
        self.assertEqual(self.client_for(self.other_student).get(url).status_code, 403)
        self.assertEqual(APIClient().get(url).status_code, 401)
        signed = self.client_for(self.manager).get("/api/payment/orders/review/").data[0]["receipt_url"]
        self.assertEqual(APIClient().get(signed).status_code, 200)

    def test_only_admin_edits_ccp_details(self):
        payload = {"rip": "00799999002582311896"}
        self.assertEqual(self.client_for(self.manager).patch("/api/payment/ccp-details/", payload, format="json").status_code, 403)
        r = self.client_for(self.admin).patch("/api/payment/ccp-details/", payload, format="json")
        self.assertEqual(r.data["rip"], "00799999002582311896")
        self.assertEqual(self.client_for(self.admin).patch("/api/payment/ccp-details/", {"rip": "abc"}, format="json").status_code, 400)
        self.assertTrue(APIClient().get("/api/payment/ccp-details/").data["configured"])

    def test_order_reference_is_random(self):
        refs = {payment_views._gen_reference() for _ in range(50)}
        self.assertEqual(len(refs), 50)
        self.assertTrue(all(r.startswith("RA-") and len(r) == 11 for r in refs))

    def test_admin_switches_student_to_manager(self):
        url = f"/api/users/{self.other_student.id}/role/"
        self.assertEqual(self.client_for(self.manager).patch(url, {"role": "manager"}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.admin).patch(url, {"role": "manager"}, format="json").data["role"], "manager")
        self.assertEqual(self.client_for(self.admin).patch(f"/api/users/{self.admin.id}/role/", {"role": "student"}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.admin).patch(url, {"role": "admin"}, format="json").status_code, 400)

    def test_coupon_validation_uses_server_price(self):
        Coupon.objects.create(code="HALF", discount_percent=50, valid_from=timezone.now() - timedelta(days=1),
                              valid_until=timezone.now() + timedelta(days=1))
        r = self.client_for(self.student).post("/api/payment/validate-coupon/", {
            "coupon_code": "HALF", "item_type": "course", "item_id": self.course.id, "original_price": 1}, format="json")
        self.assertEqual(r.data["original_price"], 20000.0)
        self.assertEqual(r.data["discounted_price"], 10000.0)


class OwnershipOfUserContentTests(SecurityBase):
    def test_cannot_edit_or_delete_others_comments(self):
        comment = CourseComment.objects.create(course=self.course, user=self.student, content="hello")
        c = self.client_for(self.other_student)
        self.assertEqual(c.patch(f"/api/comments/{comment.id}/", {"content": "pwned"}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/comments/{comment.id}/").status_code, 403)
        r = self.client_for(self.student).patch(f"/api/comments/{comment.id}/", {"content": "edited", "is_read": True}, format="json")
        self.assertEqual(r.status_code, 200)
        comment.refresh_from_db()
        self.assertEqual((comment.content, comment.is_read), ("edited", False))

    def test_conversation_participants_cannot_be_reassigned(self):
        conv = Conversation.objects.create(student=self.student, teacher=self.teacher)
        c = self.client_for(self.student)
        self.assertEqual(c.patch(f"/api/conversations/{conv.id}/", {"teacher": self.other_teacher.id}, format="json").status_code, 405)
        self.assertEqual(c.delete(f"/api/conversations/{conv.id}/").status_code, 405)
        self.assertEqual(self.client_for(self.other_student).get(f"/api/conversations/{conv.id}/messages/").status_code, 404)

    def test_student_cannot_resolve_own_complaint(self):
        complaint = Complaint.objects.create(student=self.student, teacher=self.teacher, reason="r")
        c = self.client_for(self.student)
        self.assertEqual(c.patch(f"/api/complaints/{complaint.id}/", {"is_resolved": True}, format="json").status_code, 405)
        self.assertEqual(c.post(f"/api/complaints/{complaint.id}/resolve/").status_code, 403)

    def test_teacher_profile_rejects_javascript_links(self):
        c = self.client_for(self.teacher)
        r = c.patch("/api/teacher/profile/", {"website": "javascript:alert(document.cookie)"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = c.patch("/api/teacher/profile/", {"linkedin": "linkedin.com/in/someone"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(TeacherProfile.objects.get(user=self.teacher).linkedin, "https://linkedin.com/in/someone")
