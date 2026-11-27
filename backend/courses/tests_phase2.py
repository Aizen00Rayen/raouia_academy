"""Security regression tests for Phase 2 (platform hardening)."""
import io
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from courses.models import AuditLog, Training
from courses.payment_views import _xls_safe
from courses.tests import MEDIA, MP4_BYTES, make_user


def jpeg_with_exif():
    img = Image.new("RGB", (40, 30), "red")
    exif = Image.Exif()
    exif[0x010F] = "SecretPhoneMaker"   # Make
    buf = io.BytesIO()
    img.save(buf, "JPEG", exif=exif)
    return buf.getvalue()


@override_settings(MEDIA_ROOT=MEDIA)
class AuthHardeningTests(TestCase):
    def setUp(self):
        self.admin = make_user("boss", "admin")
        self.admin.set_password("Correct-Horse-Battery-9")
        self.admin.save()

    def login(self, password, ip="203.0.113.7"):
        return APIClient().post("/api/auth/login/", {"username": "boss", "password": password},
                                format="json", HTTP_X_FORWARDED_FOR=ip)

    def test_access_token_is_short_lived(self):
        from rest_framework_simplejwt.settings import api_settings
        self.assertLessEqual(api_settings.ACCESS_TOKEN_LIFETIME.total_seconds(), 15 * 60)

    def test_bruteforce_is_locked_out(self):
        codes = [self.login(f"wrong-{i}").status_code for i in range(5)]
        self.assertTrue(all(c in (400, 401) for c in codes), codes)
        # 6th attempt (even with the right password) is refused: locked or throttled.
        self.assertEqual(self.login("Correct-Horse-Battery-9").status_code, 429)

    def test_refresh_rotation_and_logout_blacklist(self):
        r = self.login("Correct-Horse-Battery-9")
        self.assertEqual(r.status_code, 200, r.content)
        refresh = r.cookies["bq_refresh"].value   # HttpOnly cookie since Phase 4
        r2 = APIClient().post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(r2.status_code, 200)
        new_refresh = r2.cookies["bq_refresh"].value
        # The old refresh token is blacklisted after rotation.
        self.assertEqual(APIClient().post("/api/auth/refresh/", {"refresh": refresh}, format="json").status_code, 401)
        # Logout revokes the current one.
        self.assertEqual(APIClient().post("/api/auth/logout/", {"refresh": new_refresh}, format="json").status_code, 205)
        self.assertEqual(APIClient().post("/api/auth/refresh/", {"refresh": new_refresh}, format="json").status_code, 401)

    def test_student_password_login_gets_student_role_only(self):
        # Raouia Academy: students may sign in with a password (e-mail accounts).
        student = make_user("stud")
        student.set_password("Some-Long-Password-1")
        student.save()
        r = APIClient().post("/api/auth/login/", {"username": "stud", "password": "Some-Long-Password-1"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["user"]["role"], "student")

    def test_health_and_json_only(self):
        r = APIClient().get("/api/health/")
        self.assertEqual(r.json(), {"status": "ok"})
        r = APIClient().get("/api/courses/", HTTP_ACCEPT="text/html")
        self.assertIn(r.status_code, (200, 406))
        self.assertNotIn(b"<html", r.content.lower())

    @override_settings(ENABLE_BRAND_REQUESTS=True)
    def test_brand_request_spam_is_throttled(self):
        payload = {"full_name": "A", "email": "a@example.com", "phone": "0555123456",
                   "product_category": "x", "description": "hello"}
        codes = [APIClient().post("/api/brand/requests/", payload, format="json", HTTP_X_FORWARDED_FOR="198.51.100.9").status_code
                 for _ in range(11)]
        self.assertEqual(codes, [201] * 10 + [429])


@override_settings(MEDIA_ROOT=MEDIA)
class UploadValidationTests(TestCase):
    def setUp(self):
        self.admin = make_user("adm", "admin")
        self.teacher = make_user("teach", "teacher")
        self.course = Training.objects.create(title="C", description="d", price_dzd=Decimal("1000"),
                                              teacher=self.teacher, submitted_by=self.teacher, status="approved")

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def post_video(self, name, data):
        return self.client_for(self.teacher).post("/api/video-lessons/", {
            "course": self.course.id, "title": "v", "video_file": SimpleUploadedFile(name, data)}, format="multipart")

    def test_video_must_be_a_real_video(self):
        self.assertEqual(self.post_video("evil.html", b"<script>alert(1)</script>").status_code, 400)
        self.assertEqual(self.post_video("fake.mp4", b"<script>alert(1)</script>").status_code, 400)
        self.assertEqual(self.post_video("ok.mp4", MP4_BYTES).status_code, 201)

    def test_book_must_be_a_real_pdf(self):
        c = self.client_for(self.admin)
        r = c.post("/api/books/", {"title": "B", "price_dzd": "1000",
                                   "book_file": SimpleUploadedFile("b.pdf", b"<html>not a pdf</html>")}, format="multipart")
        self.assertEqual(r.status_code, 400)
        r = c.post("/api/books/", {"title": "B", "price_dzd": "1000",
                                   "book_file": SimpleUploadedFile("b.pdf", b"%PDF-1.7\n...")}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)

    def test_svg_and_polyglot_images_rejected(self):
        c = self.client_for(self.teacher)
        svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        r = c.patch(f"/api/courses/{self.course.id}/", {"cover_image": SimpleUploadedFile("x.svg", svg)}, format="multipart")
        self.assertEqual(r.status_code, 400)

    def test_image_is_reencoded_without_exif_and_renamed(self):
        r = self.client_for(self.teacher).patch(
            f"/api/courses/{self.course.id}/",
            {"cover_image": SimpleUploadedFile("my-home-photo.jpg", jpeg_with_exif(), content_type="image/jpeg")},
            format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        self.course.refresh_from_db()
        self.assertNotIn("my-home-photo", self.course.cover_image.name)
        data = self.course.cover_image.read()
        self.assertNotIn(b"SecretPhoneMaker", data)
        self.assertEqual(Image.open(io.BytesIO(data)).format, "JPEG")


class MiscHardeningTests(TestCase):
    def test_excel_formula_injection_neutralised(self):
        self.assertEqual(_xls_safe("=HYPERLINK(\"http://evil\")"), "'=HYPERLINK(\"http://evil\")")
        self.assertEqual(_xls_safe("+cmd"), "'+cmd")
        self.assertEqual(_xls_safe("Amina"), "Amina")

    def test_admin_actions_are_audited(self):
        admin, student, teacher = make_user("a1", "admin"), make_user("s1"), make_user("t1", "teacher")
        course = Training.objects.create(title="C", description="d", price_dzd=Decimal("1000"), teacher=teacher)
        c = APIClient()
        c.force_authenticate(admin)
        c.post("/api/enrollments/grant/", {"student_id": student.id, "course_id": course.id}, format="json",
               HTTP_X_FORWARDED_FOR="192.0.2.44")
        entry = AuditLog.objects.get(action="enrollment.grant")
        self.assertEqual((entry.actor_id, entry.ip_address), (admin.id, "192.0.2.44"))
