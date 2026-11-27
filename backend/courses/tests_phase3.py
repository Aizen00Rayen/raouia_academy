"""Regression tests for Phase 3 functional bug fixes."""
from decimal import Decimal
from unittest import mock

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from courses import payment_views
from courses.models import Book, Payment, Training
from courses.tests import make_user


class PriceConsistencyTests(TestCase):
    def setUp(self):
        self.admin = make_user("adm", "admin")
        self.student = make_user("stu")
        self.teacher = make_user("tea", "teacher")

    def test_displayed_price_equals_charged_price(self):
        course = Training.objects.create(title="C", description="d", price_dzd=Decimal("12345"),
                                         discount_percent=10, admin_discount_percent=5,
                                         teacher=self.teacher, status="approved")
        shown = APIClient().get(f"/api/courses/{course.id}/").data["discounted_price"]
        payment_views.PAYPART_TOKEN = "t"
        c = APIClient()
        c.force_authenticate(self.student)
        with mock.patch.object(payment_views, "_paypart_create_invitation", return_value={"invitation": {"uuid": "u"}}):
            c.post("/api/payment/initiate/", {"item_type": "course", "item_id": course.id}, format="json")
        self.assertEqual(Decimal(str(shown)), Payment.objects.get().amount)  # 12345 * 0.85 = 10493

    def test_price_floor_is_shown_not_hidden(self):
        """A 90% discount on 5000 DZD can't go below Paypart's 1000 DZD minimum:
        the page must show 1000, not 500."""
        book = Book.objects.create(title="B", price_dzd=Decimal("5000"), admin_discount_percent=90)
        self.assertEqual(APIClient().get(f"/api/books/{book.id}/").data["discounted_price"], 1000.0)

    def test_price_below_paypart_minimum_rejected(self):
        c = APIClient()
        c.force_authenticate(self.admin)
        r = c.post("/api/books/", {"title": "Cheap", "price_dzd": "500"}, format="json")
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
        self.assertEqual(r.json(), {"students": 2, "courses": 1, "teachers": 2, "books": 0})
