"""Regression tests for Phase 3 functional bug fixes."""
from decimal import Decimal

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from courses.models import Payment, PaymentSettings, Training
from courses.tests import MEDIA, make_user


class PriceConsistencyTests(TestCase):
    def setUp(self):
        self.admin = make_user("adm", "admin")
        self.student = make_user("stu")
        self.teacher = make_user("tea", "teacher")

    @override_settings(MEDIA_ROOT=MEDIA)
    def test_displayed_price_equals_charged_price(self):
        course = Training.objects.create(title="C", description="d", price_dzd=Decimal("12345"),
                                         discount_percent=10, admin_discount_percent=5,
                                         teacher=self.teacher, status="approved")
        shown = APIClient().get(f"/api/courses/{course.id}/").data["discounted_price"]
        PaymentSettings.objects.update_or_create(pk=1, defaults=dict(holder_name="R", rip="1"))
        c = APIClient()
        c.force_authenticate(self.student)
        receipt = SimpleUploadedFile("r.pdf", b"%PDF-1.4 r", content_type="application/pdf")
        c.post("/api/payment/orders/", {"item_type": "course", "item_id": course.id, "receipt": receipt}, format="multipart")
        self.assertEqual(Decimal(str(shown)), Payment.objects.get().amount)  # 12345 * 0.85 = 10493

    def test_price_floor_is_shown_not_hidden(self):
        """A 90% discount on 5000 DZD can't go below the 1000 DZD minimum:
        the page must show 1000, not 500."""
        course = Training.objects.create(title="B", description="d", price_dzd=Decimal("5000"),
                                         admin_discount_percent=90, teacher=self.teacher, status="approved")
        self.assertEqual(APIClient().get(f"/api/courses/{course.id}/").data["discounted_price"], 1000.0)

    def test_price_below_minimum_rejected(self):
        c = APIClient()
        c.force_authenticate(self.admin)
        r = c.post("/api/courses/", {"title": "Cheap", "description": "d", "price_dzd": "500"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("price_dzd", r.data)


class PublicStatsTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_real_counts_without_personal_data(self):
        make_user("s1"), make_user("s2"), make_user("t1", "teacher"), make_user("t2", "teacher", approved=False)
        teacher = make_user("t3", "teacher")
        Training.objects.create(title="A", description="d", price_dzd=Decimal("2000"), teacher=teacher, status="approved")
        Training.objects.create(title="P", description="d", price_dzd=Decimal("2000"), teacher=teacher, status="pending")
        r = APIClient().get("/api/public-stats/")
        self.assertEqual(r.json(), {"students": 2, "courses": 1, "teachers": 2})
