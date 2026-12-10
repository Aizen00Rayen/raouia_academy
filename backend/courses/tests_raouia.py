"""Raouia Academy scope: single instructor, removed features stay gone, accounts, orders."""
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APIClient

from courses.models import VideoLesson
from courses.tests import MP4_BYTES, SecurityBase
from users import views as user_views
from users.models import CustomUser


class RaouiaScopeTests(SecurityBase):
    def test_brand_request_endpoint_is_gone(self):
        payload = {"full_name": "A", "email": "a@example.com", "phone": "0555123456",
                   "product_category": "x", "description": "hello"}
        r = APIClient().post("/api/brand/requests/", payload, format="json")
        self.assertEqual(r.status_code, 404)

    def _google_signup(self, role):
        token_res = mock.Mock(ok=True)
        token_res.json.return_value = {"id_token": "tok"}
        claims = {"sub": "g-123", "email": "new@example.com", "email_verified": True}
        with mock.patch.object(user_views.requests, "post", return_value=token_res), \
             mock.patch.object(user_views.google_id_token, "verify_oauth2_token", return_value=claims):
            return APIClient().post("/api/auth/google/", {
                "code": "c", "username": "newbie", "full_name": "New Student", "role": role,
            }, format="json")

    def test_teacher_signup_becomes_student(self):
        r = self._google_signup("teacher")
        self.assertEqual(r.status_code, 200, r.data)
        user = CustomUser.objects.get(username="newbie")
        self.assertEqual((user.role, user.is_approved), ("student", True))

    def test_admin_upload_is_published_immediately(self):
        r = self.client_for(self.admin).post("/api/video-lessons/", {
            "course": self.course.id, "title": "By admin",
            "video_file": SimpleUploadedFile("a.mp4", MP4_BYTES, content_type="video/mp4"),
        }, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(VideoLesson.objects.get(title="By admin").status, "approved")


# ─── Phase 3: modules, course attachments, purchase history ──────────────────

from decimal import Decimal  # noqa: E402

from courses.models import CourseAttachment, Enrollment, Module, Payment  # noqa: E402

PDF_BYTES = b"%PDF-1.4\n% Raouia guide\n" + b"0" * 64


class ModuleTests(SecurityBase):
    def test_admin_creates_module_and_assigns_lesson(self):
        c = self.client_for(self.admin)
        r = c.post("/api/modules/", {"course": self.course.id, "title": "Préparation de la peau", "order": 1}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        r = c.patch(f"/api/video-lessons/{self.video.id}/", {"module": r.data["id"]}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        detail = APIClient().get(f"/api/courses/{self.course.id}/").data
        self.assertEqual([m["title"] for m in detail["modules"]], ["Préparation de la peau"])
        self.assertEqual(detail["videos"][0]["module"], detail["modules"][0]["id"])

    def test_student_and_other_teacher_cannot_write_modules(self):
        payload = {"course": self.course.id, "title": "x"}
        self.assertEqual(self.client_for(self.student).post("/api/modules/", payload, format="json").status_code, 403)
        r = self.client_for(self.other_teacher).post("/api/modules/", payload, format="json")
        self.assertEqual(r.status_code, 403)
        m = Module.objects.create(course=self.course, title="Mine")
        r = self.client_for(self.other_teacher).patch(f"/api/modules/{m.id}/", {"title": "hacked"}, format="json")
        self.assertEqual(r.status_code, 403)

    def test_lesson_cannot_use_module_of_another_course(self):
        foreign = Module.objects.create(course=self.other_course, title="Other")
        r = self.client_for(self.admin).patch(f"/api/video-lessons/{self.video.id}/", {"module": foreign.id}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_modules_of_unpublished_course_are_hidden(self):
        Module.objects.create(course=self.draft, title="Secret")
        r = APIClient().get(f"/api/modules/?course={self.draft.id}")
        self.assertEqual(r.data, [])


class CourseAttachmentTests(SecurityBase):
    def setUp(self):
        super().setUp()
        self.attachment = CourseAttachment.objects.create(
            course=self.course, title="Guide Raouia",
            file=SimpleUploadedFile("g.pdf", PDF_BYTES, content_type="application/pdf"),
        )

    def _detail_attachment(self, user=None):
        return self.client_for(user).get(f"/api/courses/{self.course.id}/").data["attachments"][0]

    def test_title_is_public_link_is_not(self):
        self.assertEqual(self._detail_attachment()["title"], "Guide Raouia")
        self.assertIsNone(self._detail_attachment()["download_url"])
        self.assertIsNone(self._detail_attachment(self.student)["download_url"])

    def test_enrolled_student_downloads_with_signed_link(self):
        enrollment = Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        # "Course only" does not include the PDF book.
        self.assertIsNone(self._detail_attachment(self.student)["download_url"])
        enrollment.offer = "book"
        enrollment.save()
        url = self._detail_attachment(self.student)["download_url"]
        self.assertIn("?st=", url)
        r = APIClient().get(url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(b"".join(r.streaming_content), PDF_BYTES)
        self.assertEqual(r["Content-Type"], "application/pdf")

    def test_other_students_and_anonymous_are_refused(self):
        url = f"/api/course-attachments/{self.attachment.id}/download/"
        self.assertEqual(APIClient().get(url).status_code, 401)
        self.assertEqual(self.client_for(self.other_student).get(url).status_code, 403)
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=False)
        self.assertEqual(self.client_for(self.student).get(url).status_code, 403)

    def test_upload_requires_owner_and_a_real_pdf(self):
        def upload(user, data):
            return self.client_for(user).post("/api/course-attachments/", {"course": self.course.id, "title": "x", **data}, format="multipart")
        ok = upload(self.admin, {"file": SimpleUploadedFile("a.pdf", PDF_BYTES, content_type="application/pdf")})
        self.assertEqual(ok.status_code, 201, ok.data)
        self.assertNotIn("file", ok.data)  # storage path never exposed
        fake = upload(self.admin, {"file": SimpleUploadedFile("b.pdf", b"<html>", content_type="application/pdf")})
        self.assertEqual(fake.status_code, 400)
        self.assertEqual(upload(self.student, {"file": SimpleUploadedFile("c.pdf", PDF_BYTES)}).status_code, 403)


class PurchaseHistoryTests(SecurityBase):
    def test_lists_only_own_payments_with_course_title(self):
        Payment.objects.create(user=self.student, item_type="course", item_id=self.course.id,
                               amount=Decimal("20000"), status="paid", redirection_tag="tag-1")
        Payment.objects.create(user=self.other_student, item_type="course", item_id=self.course.id,
                               amount=Decimal("20000"), status="paid", redirection_tag="tag-2")
        r = self.client_for(self.student).get("/api/payment/my-payments/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data), 1)
        self.assertEqual((r.data[0]["title"], r.data[0]["status"]), ("Paid course", "paid"))
        self.assertEqual(APIClient().get("/api/payment/my-payments/").status_code, 401)


class CertificateTests(SecurityBase):
    def test_certificate_after_all_lessons(self):
        from courses.models import VideoProgress
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        self.video.duration_seconds = 4200
        self.video.save(update_fields=["duration_seconds"])
        url = f"/api/courses/{self.course.id}/certificate/"
        self.assertEqual(self.client_for(self.student).get(url).status_code, 400)  # not finished yet
        VideoProgress.objects.create(student=self.student, video=self.video, is_completed=True)
        r = self.client_for(self.student).get(url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r["Content-Type"], "application/pdf")
        self.assertTrue(r.content.startswith(b"%PDF"))

    def test_hours_label(self):
        from courses.certificate import format_hours
        self.assertEqual([format_hours(s) for s in (2700, 25200, 24600)], ["45 min", "7 h", "6 h 50"])


# ─── Phase 5: e-mail accounts, password reset, session limit ─────────────────

import re as _re  # noqa: E402

from django.core import mail  # noqa: E402
from django.core.cache import cache  # noqa: E402
from django.test import TestCase as _TestCase  # noqa: E402
from rest_framework_simplejwt.tokens import RefreshToken  # noqa: E402

from users.sessions import active_sessions  # noqa: E402

STRONG = "Maquillage-2026"


@override_settings(MAX_ACTIVE_SESSIONS=2, AXES_ENABLED=False)
class AccountTests(_TestCase):
    def setUp(self):
        cache.clear()  # throttles

    def register(self, **extra):
        data = {"full_name": "Sara Mezian", "email": "Sara@Example.test", "phone": "0555 00 00 00", "password": STRONG, **extra}
        return APIClient().post("/api/auth/register/", data, format="json")

    def login(self, identifier, password=STRONG):
        return APIClient().post("/api/auth/login/", {"username": identifier, "password": password}, format="json")

    def test_register_creates_student_and_signs_in(self):
        r = self.register()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("access", r.data)
        self.assertNotIn("refresh", r.data)  # refresh token only in the HttpOnly cookie
        self.assertIn("ra_refresh", r.cookies)
        user = CustomUser.objects.get(email="sara@example.test")
        self.assertEqual((user.role, user.is_approved, user.username), ("student", True, "sara"))

    def test_register_rejects_duplicate_email_and_weak_password(self):
        self.register()
        self.assertEqual(self.register(email="sara@example.test").status_code, 400)
        r = self.register(email="other@example.test", password="12345678")
        self.assertEqual(r.status_code, 400)
        self.assertIn("password", r.data)

    def test_student_logs_in_with_email_or_username(self):
        self.register()
        self.assertEqual(self.login("sara@example.test").status_code, 200)
        self.assertEqual(self.login("SARA").status_code, 200)
        r = self.login("sara@example.test", "wrong-password")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(str(r.data["detail"]), "Identifiant ou mot de passe incorrect.")

    def test_google_only_account_cannot_log_in_with_password(self):
        u = CustomUser.objects.create(username="googler", email="g@example.test", role="student", is_approved=True)
        u.set_unusable_password()
        u.save()
        self.assertEqual(self.login("g@example.test", "anything-1234").status_code, 401)

    def test_only_two_devices_stay_signed_in(self):
        self.register()
        user = CustomUser.objects.get(email="sara@example.test")
        first = self.login("sara").cookies["ra_refresh"].value
        self.login("sara")
        self.login("sara")
        self.assertEqual(active_sessions(user).count(), 2)
        # The oldest device can no longer refresh.
        c = APIClient()
        c.cookies["ra_refresh"] = first
        self.assertEqual(c.post("/api/auth/refresh/").status_code, 401)

    def test_admin_is_not_limited(self):
        admin = CustomUser.objects.create_user(username="boss", email="boss@example.test", password=STRONG, role="admin", is_approved=True)
        for _ in range(3):
            self.assertEqual(self.login("boss").status_code, 200)
        self.assertEqual(active_sessions(admin).count(), 3)

    def test_password_reset_by_email_ends_all_sessions(self):
        self.register()
        user = CustomUser.objects.get(email="sara@example.test")
        r = APIClient().post("/api/auth/password/forgot/", {"email": "sara@example.test"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        link = _re.search(r"reset-password\?uid=([\w-]+)&token=([\w-]+)", mail.outbox[0].body)
        uid, token = link.groups()
        new = "Nouveau-Mot-2026"
        r = APIClient().post("/api/auth/password/reset/", {"uid": uid, "token": token, "password": new}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(active_sessions(user).count(), 0)
        self.assertEqual(self.login("sara", new).status_code, 200)
        # The link works only once.
        again = APIClient().post("/api/auth/password/reset/", {"uid": uid, "token": token, "password": "Autre-Mot-2026"}, format="json")
        self.assertEqual(again.status_code, 400)

    def test_forgot_password_does_not_reveal_accounts(self):
        r = APIClient().post("/api/auth/password/forgot/", {"email": "nobody@example.test"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_reset_rejects_bad_token(self):
        self.register()
        r = APIClient().post("/api/auth/password/reset/", {"uid": "MQ", "token": "nope", "password": "Nouveau-Mot-2026"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_admin_signs_user_out_everywhere(self):
        self.register()
        user = CustomUser.objects.get(email="sara@example.test")
        admin = CustomUser.objects.create_user(username="boss", email="boss@example.test", password=STRONG, role="admin", is_approved=True)
        c = APIClient()
        c.force_authenticate(admin)
        self.assertEqual(c.post(f"/api/users/{user.id}/logout-all/").data["sessions_ended"], 1)
        self.assertEqual(active_sessions(user).count(), 0)
        c.force_authenticate(user)
        self.assertEqual(c.post(f"/api/users/{admin.id}/logout-all/").status_code, 403)


class GoogleOneTapSignupTests(SecurityBase):
    def test_unknown_google_account_is_created_on_first_sign_in(self):
        token_res = mock.Mock(ok=True)
        token_res.json.return_value = {"id_token": "tok"}
        claims = {"sub": "g-777", "email": "lina@example.test", "email_verified": True, "name": "Lina B"}
        with mock.patch.object(user_views.requests, "post", return_value=token_res), \
             mock.patch.object(user_views.google_id_token, "verify_oauth2_token", return_value=claims):
            r = APIClient().post("/api/auth/google/", {"code": "c"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        user = CustomUser.objects.get(email="lina@example.test")
        self.assertEqual((user.full_name, user.username, user.role), ("Lina B", "lina", "student"))


class BootstrapCommandTests(_TestCase):
    def test_bootstrap_is_idempotent_and_creates_a_draft(self):
        import os
        from io import StringIO
        from django.core.management import call_command
        from courses.models import Module, PaymentSettings, Training
        with mock.patch.dict(os.environ, {"DJANGO_ADMIN_PASSWORD": "Setup-Pass-2026"}):
            for _ in range(2):
                call_command("bootstrap_academy", "--admin-email", "a@example.test", "--no-input", "--price", "20000", stdout=StringIO())
        admin = CustomUser.objects.get(username="admin")
        self.assertEqual((admin.role, admin.is_superuser), ("admin", True))
        self.assertTrue(admin.check_password("Setup-Pass-2026"))
        self.assertEqual(admin.full_name, "Raouia Djendi")
        self.assertFalse(CustomUser.objects.filter(username="raouia").exists())  # one account: the admin is Raouia
        course = Training.objects.get()
        self.assertEqual(course.teacher, admin)
        self.assertEqual((course.status, course.price_dzd), (Training.STATUS_DRAFT, 20000))
        self.assertEqual(Module.objects.filter(course=course).count(), 3)
        self.assertEqual(PaymentSettings.objects.count(), 1)
        # Draft courses are not public.
        listed = APIClient().get("/api/courses/").data
        self.assertEqual(listed if isinstance(listed, list) else listed.get("results"), [])

    def test_weak_admin_password_is_refused(self):
        import os
        from io import StringIO
        from django.core.management import call_command
        from django.core.management.base import CommandError
        with mock.patch.dict(os.environ, {"DJANGO_ADMIN_PASSWORD": "123"}):
            with self.assertRaises(CommandError):
                call_command("bootstrap_academy", "--admin-email", "a@example.test", "--no-input", stdout=StringIO())
