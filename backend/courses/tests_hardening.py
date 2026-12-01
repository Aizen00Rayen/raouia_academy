"""Security hardening (Dec 2026): information exposure, comments, previews,
Google account linking, deny-by-default and API caching."""
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from courses.models import CourseComment, Enrollment, Training, VideoLesson
from courses.tests import SecurityBase
from users import views as user_views
from users.models import CustomUser


class PublicCourseDataTests(SecurityBase):
    def test_anonymous_course_data_has_no_usernames_or_review_fields(self):
        data = APIClient().get(f"/api/courses/{self.course.id}/").data
        for field in ("submitted_by", "submitted_by_details", "rejection_reason", "admin_discount_percent"):
            self.assertNotIn(field, data)
        self.assertNotIn("username", data["teacher_details"])
        self.assertTrue(data["teacher_details"]["name"])

    def test_admin_still_sees_review_fields(self):
        data = self.client_for(self.admin).get(f"/api/courses/{self.course.id}/").data
        self.assertIn("submitted_by_details", data)
        self.assertIn("username", data["teacher_details"])


class CommentAccessTests(SecurityBase):
    def test_anonymous_cannot_read_comments(self):
        CourseComment.objects.create(course=self.course, user=self.student, content="hi")
        self.assertEqual(APIClient().get(f"/api/comments/?course_id={self.course.id}").status_code, 401)

    def test_only_enrolled_can_post_and_read(self):
        outsider = self.client_for(self.other_student)
        r = outsider.post("/api/comments/", {"course": self.course.id, "content": "spam"}, format="json")
        self.assertEqual(r.status_code, 403)
        self.student.full_name = "Sara M"
        self.student.save()
        CourseComment.objects.create(course=self.course, user=self.student, content="hi")
        self.assertEqual(outsider.get(f"/api/comments/?course_id={self.course.id}").data, [])

        Enrollment.objects.create(student=self.other_student, course=self.course, is_approved=True)
        r = outsider.post("/api/comments/", {"course": self.course.id, "content": "question"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        names = [c["user_name"] for c in outsider.get(f"/api/comments/?course_id={self.course.id}").data]
        self.assertIn("Sara M", names)
        self.assertNotIn(self.student.username, names)  # display name, never the username

    def test_cannot_comment_on_draft(self):
        Enrollment.objects.create(student=self.student, course=self.draft, is_approved=True)
        r = self.client_for(self.student).post("/api/comments/", {"course": self.draft.id, "content": "x"}, format="json")
        self.assertEqual(r.status_code, 403)


class DraftPreviewTests(SecurityBase):
    def test_free_preview_of_unpublished_course_is_private(self):
        video = VideoLesson.objects.create(
            course=self.draft, title="Preview", status="approved", is_free_preview=True,
            video_file=SimpleUploadedFile("p.mp4", b"0" * 100, content_type="video/mp4"),
        )
        self.assertEqual(APIClient().get(f"/api/video-lessons/{video.id}/stream/").status_code, 401)
        self.draft.status = Training.STATUS_APPROVED
        self.draft.save()
        self.assertEqual(APIClient().get(f"/api/video-lessons/{video.id}/stream/").status_code, 200)


class GoogleLinkTakeoverTests(SecurityBase):
    def _google(self, email):
        token_res = mock.Mock(ok=True)
        token_res.json.return_value = {"id_token": "tok"}
        claims = {"sub": "g-1", "email": email, "email_verified": True, "name": "Real Owner"}
        with mock.patch.object(user_views.requests, "post", return_value=token_res), \
             mock.patch.object(user_views.google_id_token, "verify_oauth2_token", return_value=claims):
            return APIClient().post("/api/auth/google/", {"code": "c"}, format="json")

    def test_pre_registered_password_is_dropped_on_google_link(self):
        squatter = CustomUser.objects.create_user("squat", email="Owner@Example.test", password="Squatter-Pass-123")
        r = self._google("owner@example.test")
        self.assertEqual(r.status_code, 200, r.data)
        squatter.refresh_from_db()
        self.assertEqual(squatter.google_sub, "g-1")
        self.assertFalse(squatter.has_usable_password())
        login = APIClient().post("/api/auth/login/", {"username": "squat", "password": "Squatter-Pass-123"}, format="json")
        self.assertEqual(login.status_code, 401)


class DefaultsTests(SecurityBase):
    def test_api_responses_are_not_cached(self):
        r = APIClient().get("/api/courses/")
        self.assertEqual(r["Cache-Control"], "no-store")
        r = self.client_for(self.student).get("/api/users/me/")
        self.assertEqual(r["Cache-Control"], "no-store")

    def test_public_endpoints_stay_public(self):
        c = APIClient()
        for url in ("/api/courses/", "/api/categories/", "/api/modules/", "/api/course-attachments/",
                    "/api/video-lessons/", "/api/public-stats/", "/api/payment/ccp-details/", "/api/health/"):
            self.assertEqual(c.get(url).status_code, 200, url)

    def test_private_endpoints_need_sign_in(self):
        c = APIClient()
        for url in ("/api/users/me/", "/api/enrollments/mine/", "/api/video-progress/", "/api/payment/my-payments/",
                    "/api/comments/", "/api/inbox/", "/api/admin/inbox/", "/api/admin/dashboard/", "/api/users/", "/api/stats/",
                    "/api/payment/orders/review/", "/api/payment/coupons/", "/api/admin/stats/detailed/"):
            self.assertEqual(c.get(url).status_code, 401, url)
