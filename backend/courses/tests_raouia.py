"""Raouia Academy scope: single instructor, no brand-building service."""
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APIClient

from courses.models import VideoLesson
from courses.tests import MP4_BYTES, SecurityBase
from users import views as user_views
from users.models import CustomUser


class RaouiaScopeTests(SecurityBase):
    def test_brand_requests_are_closed_by_default(self):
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

    @override_settings(ALLOW_TEACHER_SIGNUP=True)
    def test_teacher_signup_still_works_when_enabled(self):
        self._google_signup("teacher")
        user = CustomUser.objects.get(username="newbie")
        self.assertEqual((user.role, user.is_approved), ("teacher", False))

    def test_admin_upload_is_published_immediately(self):
        r = self.client_for(self.admin).post("/api/video-lessons/", {
            "course": self.course.id, "title": "By admin",
            "video_file": SimpleUploadedFile("a.mp4", MP4_BYTES, content_type="video/mp4"),
        }, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(VideoLesson.objects.get(title="By admin").status, "approved")
