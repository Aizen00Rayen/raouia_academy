"""Course offers: course 15,000 / + PDF book 18,000 / + book and one month of follow-up 25,000."""
from datetime import timedelta
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from courses.models import Coupon, CourseAttachment, Enrollment, Payment, PaymentSettings
from courses.tests import MEDIA, SecurityBase

PDF = b"%PDF-1.4 receipt"


@override_settings(MEDIA_ROOT=MEDIA)
class OfferTests(SecurityBase):
    def setUp(self):
        super().setUp()
        c = self.course
        c.price_dzd, c.price_book_dzd, c.price_coaching_dzd = Decimal("15000"), Decimal("18000"), Decimal("25000")
        c.save()
        PaymentSettings.objects.update_or_create(pk=1, defaults=dict(holder_name="Raouia", rip="00799999"))

    def order(self, user, **extra):
        receipt = SimpleUploadedFile("r.pdf", PDF, content_type="application/pdf")
        return self.client_for(user).post("/api/payment/orders/", {"item_type": "course", "item_id": self.course.id,
                                                                   "receipt": receipt, **extra}, format="multipart")

    def approve(self, payment_id):
        return self.client_for(self.admin).post(f"/api/payment/orders/{payment_id}/approve/")

    def test_course_lists_its_offers(self):
        offers = APIClient().get(f"/api/courses/{self.course.id}/").data["offers"]
        self.assertEqual([(o["key"], o["discounted_price"]) for o in offers],
                         [("course", 15000.0), ("book", 18000.0), ("coaching", 25000.0)])
        self.assertEqual([o["includes_book"] for o in offers], [False, True, True])

    def test_offer_without_price_is_not_on_sale(self):
        self.course.price_coaching_dzd = None
        self.course.save()
        self.assertEqual([o["key"] for o in APIClient().get(f"/api/courses/{self.course.id}/").data["offers"]], ["course", "book"])
        self.assertEqual(self.order(self.student, offer="coaching").status_code, 400)

    def test_each_offer_charges_its_price(self):
        for user, offer, amount in ((self.student, "book", 18000), (self.other_student, "coaching", 25000)):
            r = self.order(user, offer=offer)
            self.assertEqual(r.status_code, 201, r.data)
            self.assertEqual(Decimal(r.data["amount"]), amount)
        self.assertEqual(self.order(self.teacher, offer="gold").status_code, 400)

    def test_coupon_applies_to_the_chosen_offer(self):
        Coupon.objects.create(code="HALF", discount_percent=50, valid_from=timezone.now() - timedelta(days=1),
                              valid_until=timezone.now() + timedelta(days=1))
        r = self.client_for(self.student).post("/api/payment/validate-coupon/", {
            "coupon_code": "HALF", "item_type": "course", "item_id": self.course.id, "offer": "book"}, format="json")
        self.assertEqual((r.data["original_price"], r.data["discounted_price"]), (18000.0, 9000.0))
        r = self.order(self.student, offer="book", coupon_code="HALF")
        self.assertEqual(Decimal(r.data["amount"]), 9000)

    def test_book_opens_the_pdf_course_only_does_not(self):
        attachment = CourseAttachment.objects.create(course=self.course, title="Livre",
                                                     file=SimpleUploadedFile("b.pdf", b"%PDF-1.4 x", content_type="application/pdf"))
        url = f"/api/course-attachments/{attachment.id}/download/"
        payment = self.order(self.student, offer="course").data
        self.approve(payment["id"])
        self.assertEqual(self.client_for(self.student).get(url).status_code, 403)
        # Upgrade to the book: pays the difference, then the PDF opens.
        r = self.order(self.student, offer="book")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Decimal(r.data["amount"]), 3000)
        self.approve(r.data["id"])
        self.assertEqual(self.client_for(self.student).get(url).status_code, 200)
        self.assertEqual(Payment.objects.get(pk=r.data["id"]).upgrade_from, "course")

    def test_no_downgrade_or_repeat(self):
        self.approve(self.order(self.student, offer="book").data["id"])
        for offer in ("course", "book"):
            self.assertEqual(self.order(self.student, offer=offer).status_code, 400, offer)

    def test_coaching_sets_one_month_follow_up(self):
        self.approve(self.order(self.student, offer="coaching").data["id"])
        e = Enrollment.objects.get(student=self.student, course=self.course)
        self.assertEqual((e.offer, e.coaching_until), ("coaching", timezone.localdate() + timedelta(days=30)))
        # Raouia sees it in her inbox.
        r = self.client_for(self.admin).post("/api/admin/inbox/start/", {"user_id": self.student.id}, format="json")
        self.assertEqual(r.data["member"]["coaching_until"], e.coaching_until.isoformat())

    def test_upgrade_never_lowers_what_is_owned(self):
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True, offer="coaching",
                                  coaching_until=timezone.localdate())
        self.assertEqual(self.order(self.student, offer="book").status_code, 400)

    def test_offer_prices_must_go_up(self):
        r = self.client_for(self.admin).patch(f"/api/courses/{self.course.id}/", {"price_book_dzd": "14000"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client_for(self.admin).patch(f"/api/courses/{self.course.id}/", {"price_coaching_dzd": None}, format="json")
        self.assertEqual(r.status_code, 200)

    def test_students_cannot_change_their_offer(self):
        e = Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        self.client_for(self.student).patch(f"/api/enrollments/{e.id}/", {"offer": "coaching"}, format="json")
        e.refresh_from_db()
        self.assertEqual(e.offer, "course")

    def test_admin_grant_picks_the_offer(self):
        r = self.client_for(self.admin).post("/api/enrollments/grant/", {"student_id": self.student.id, "course_id": self.course.id,
                                                                          "offer": "coaching"}, format="json")
        self.assertIn(r.status_code, (200, 201))
        self.assertEqual(Enrollment.objects.get(student=self.student).offer, "coaching")
