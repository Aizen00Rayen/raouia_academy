"""Phase 4 security tests: HttpOnly refresh cookie and admin TOTP 2FA."""
import time

from django.test import TestCase
from rest_framework.test import APIClient

from courses.tests import make_user
from users.totp import _code


class RefreshCookieTests(TestCase):
    def setUp(self):
        self.admin = make_user("boss", "admin")
        self.admin.set_password("Correct-Horse-Battery-9")
        self.admin.save()
        self.c = APIClient()

    def login(self, **extra):
        return self.c.post("/api/auth/login/", {"username": "boss", "password": "Correct-Horse-Battery-9", **extra}, format="json")

    def test_refresh_token_only_in_httponly_cookie(self):
        r = self.login()
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)
        self.assertNotIn("refresh", r.data)  # never exposed to JavaScript
        cookie = r.cookies["bq_refresh"]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Strict")
        self.assertEqual(cookie["path"], "/api/auth/")

    def test_refresh_with_cookie_rotates_and_blacklists(self):
        self.login()
        old = self.c.cookies["bq_refresh"].value
        r = self.c.post("/api/auth/refresh/", {}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("access", r.data)
        self.assertNotIn("refresh", r.data)
        self.assertNotEqual(self.c.cookies["bq_refresh"].value, old)
        # The previous refresh token is dead.
        r = APIClient().post("/api/auth/refresh/", {"refresh": old}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_logout_revokes_cookie_token(self):
        self.login()
        token = self.c.cookies["bq_refresh"].value
        r = self.c.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(r.status_code, 205)
        self.assertEqual(r.cookies["bq_refresh"].value, "")
        self.assertEqual(APIClient().post("/api/auth/refresh/", {"refresh": token}, format="json").status_code, 401)

    def test_no_cookie_means_401(self):
        self.assertEqual(APIClient().post("/api/auth/refresh/", {}, format="json").status_code, 401)


class AdminTwoFactorTests(TestCase):
    def setUp(self):
        self.admin = make_user("boss", "admin")
        self.admin.set_password("Correct-Horse-Battery-9")
        self.admin.save()
        self.c = APIClient()
        self.c.force_authenticate(self.admin)

    def code(self, offset_steps=0):
        self.admin.refresh_from_db()
        return _code(self.admin.totp_secret, int(time.time() // 30) + offset_steps)

    def enable(self):
        r = self.c.post("/api/auth/2fa/setup/")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["otpauth_uri"].startswith("otpauth://totp/Raouia%20Academy%3Aboss?secret="))
        r = self.c.post("/api/auth/2fa/enable/", {"code": self.code()}, format="json")
        self.assertEqual(r.status_code, 200, r.data)

    def password_login(self, **extra):
        return APIClient().post("/api/auth/login/", {"username": "boss", "password": "Correct-Horse-Battery-9", **extra}, format="json")

    def test_enable_requires_valid_code(self):
        self.c.post("/api/auth/2fa/setup/")
        self.assertEqual(self.c.post("/api/auth/2fa/enable/", {"code": "000000"}, format="json").status_code, 400)
        self.admin.refresh_from_db()
        self.assertFalse(self.admin.totp_enabled)

    def test_login_requires_code_once_enabled(self):
        self.enable()
        r = self.password_login()
        self.assertEqual(r.status_code, 400)
        self.assertIn("otp_required", r.data)
        self.assertEqual(self.password_login(otp="123456").status_code, 400)
        r = self.password_login(otp=self.code(1))  # next step: the enabling code's step is spent
        self.assertEqual(r.status_code, 200, r.data)

    def test_code_cannot_be_replayed(self):
        self.enable()
        code = self.code(1)
        self.assertEqual(self.password_login(otp=code).status_code, 200)
        self.assertEqual(self.password_login(otp=code).status_code, 400)

    def test_disable_requires_code_and_is_audited(self):
        from courses.models import AuditLog
        self.enable()
        self.assertEqual(self.c.post("/api/auth/2fa/disable/", {"code": "000000"}, format="json").status_code, 400)
        r = self.c.post("/api/auth/2fa/disable/", {"code": self.code(1)}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(list(AuditLog.objects.values_list("action", flat=True).order_by("id")),
                         ["user.2fa_enabled", "user.2fa_disabled"])

    def test_non_admin_forbidden(self):
        c = APIClient()
        c.force_authenticate(make_user("stud"))
        self.assertEqual(c.post("/api/auth/2fa/setup/").status_code, 403)
