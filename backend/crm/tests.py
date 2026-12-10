"""Funnel form and CRM: validation, de-duplication, assignment, permissions,
history, statistics, team, attribution of paid orders."""
from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from courses.models import Payment, PaymentSettings, Training
from courses.tests import MEDIA, make_user
from users.models import CustomUser

from .models import CrmSettings, Lead, LeadActivity
from .phone import normalize_phone


def client(user=None):
    c = APIClient()
    if user is not None:
        c.force_authenticate(user)
    return c


FORM = {"full_name": "Sara Kaci", "phone": "0661 23 45 67", "wilaya": "Alger", "level": "beginner",
        "goal": "work", "best_time": "evening", "utm_source": "instagram", "utm_campaign": "story-dec"}


class Base(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = make_user("raouia", "admin")
        self.manager = make_user("chef", "manager")
        self.c1 = make_user("conf1", "confirmatrice")
        self.c2 = make_user("conf2", "confirmatrice")
        self.student = make_user("eleve")
        self.course = Training.objects.create(title="Masterclass", description="d", price_dzd=Decimal("15000"),
                                              teacher=self.admin, status=Training.STATUS_APPROVED)

    def lead(self, **kw):
        defaults = dict(full_name="Lead", phone="0770000000", course=self.course)
        defaults.update(kw)
        return Lead.objects.create(**defaults)


class PhoneTests(TestCase):
    def test_algerian_mobiles(self):
        for raw in ("0661234567", "+213 661 23 45 67", "00213661234567", "661234567", "06-61-23-45-67"):
            self.assertEqual(normalize_phone(raw), "0661234567", raw)
        for raw in ("021234567", "0861234567", "12345", "", None, "06612345678"):
            self.assertIsNone(normalize_phone(raw), raw)


class FunnelFormTests(Base):
    def test_lead_is_created_assigned_and_logged(self):
        r = client().post("/api/funnel/leads/", FORM, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data, {"ok": True})  # nothing about the lead leaks back
        lead = Lead.objects.get()
        self.assertEqual((lead.phone, lead.status, lead.source, lead.utm_source), ("0661234567", "new", "funnel", "instagram"))
        self.assertEqual(lead.course, self.course)
        self.assertIn(lead.assigned_to, (self.c1, self.c2))
        self.assertEqual(set(lead.activities.values_list("kind", flat=True)), {"created", "assign"})

    def test_validation(self):
        r = client().post("/api/funnel/leads/", {**FORM, "phone": "123", "full_name": ""}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("phone", r.data)
        self.assertIn("full_name", r.data)
        self.assertEqual(Lead.objects.count(), 0)

    def test_honeypot_pretends_success(self):
        r = client().post("/api/funnel/leads/", {**FORM, "website": "http://spam"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Lead.objects.count(), 0)

    def test_same_phone_updates_the_open_lead(self):
        client().post("/api/funnel/leads/", FORM, format="json")
        r = client().post("/api/funnel/leads/", {**FORM, "phone": "+213661234567", "wilaya": "Oran"}, format="json")
        self.assertEqual(r.status_code, 200)
        lead = Lead.objects.get()
        self.assertEqual(lead.wilaya, "Alger")  # never overwritten (see HardeningTests)
        self.assertTrue(lead.activities.filter(kind="resubmitted").exists())
        # A closed lead does not block a new one.
        lead.status = Lead.NOT_FIT
        lead.save()
        client().post("/api/funnel/leads/", FORM, format="json")
        self.assertEqual(Lead.objects.count(), 2)

    def test_rate_limited_per_ip(self):
        from crm.views import LeadThrottle
        original = LeadThrottle.THROTTLE_RATES
        LeadThrottle.THROTTLE_RATES = {**original, "lead": "2/hour"}
        try:
            codes = [client().post("/api/funnel/leads/", {**FORM, "phone": f"066123456{i}"}, format="json").status_code for i in range(3)]
        finally:
            LeadThrottle.THROTTLE_RATES = original
        self.assertEqual(codes, [201, 201, 429])


class AssignmentTests(Base):
    def test_round_robin_by_open_load(self):
        for i in range(4):
            client().post("/api/funnel/leads/", {**FORM, "phone": f"066000000{i}"}, format="json")
        counts = sorted(Lead.objects.values_list("assigned_to", flat=True))
        self.assertEqual(counts.count(self.c1.id), 2)
        self.assertEqual(counts.count(self.c2.id), 2)

    def test_pool_when_auto_assign_off_or_nobody(self):
        s = CrmSettings.load()
        s.auto_assign = False
        s.save()
        client().post("/api/funnel/leads/", FORM, format="json")
        self.assertIsNone(Lead.objects.get().assigned_to)

    def test_inactive_confirmatrice_gets_nothing(self):
        self.c2.is_active = False
        self.c2.save()
        for i in range(3):
            client().post("/api/funnel/leads/", {**FORM, "phone": f"066000000{i}"}, format="json")
        self.assertEqual(set(Lead.objects.values_list("assigned_to", flat=True)), {self.c1.id})


class PermissionTests(Base):
    def test_students_and_anonymous_have_no_crm(self):
        for url in ("/api/crm/leads/", "/api/crm/stats/", "/api/crm/me/", "/api/crm/settings/"):
            self.assertEqual(client(self.student).get(url).status_code, 403, url)
            self.assertEqual(client().get(url).status_code, 401, url)

    def test_confirmatrice_sees_own_and_pool_only(self):
        mine, theirs, pool = self.lead(assigned_to=self.c1, phone="0770000001"), self.lead(assigned_to=self.c2, phone="0770000002"), self.lead(phone="0770000003")
        ids = {x["id"] for x in client(self.c1).get("/api/crm/leads/").data}
        self.assertEqual(ids, {mine.id, pool.id})
        self.assertEqual(client(self.c1).get(f"/api/crm/leads/{theirs.id}/").status_code, 404)
        self.assertEqual(client(self.c1).patch(f"/api/crm/leads/{theirs.id}/", {"status": "confirmed"}, format="json").status_code, 404)
        self.assertEqual(len(client(self.manager).get("/api/crm/leads/").data), 3)

    def test_working_a_pool_lead_claims_it(self):
        pool = self.lead()
        r = client(self.c1).patch(f"/api/crm/leads/{pool.id}/", {"status": "no_answer"}, format="json")
        self.assertEqual(r.status_code, 200)
        pool.refresh_from_db()
        self.assertEqual((pool.assigned_to, pool.status), (self.c1, "no_answer"))
        # Now it is hers: the other confirmatrice no longer sees it.
        self.assertEqual(client(self.c2).get(f"/api/crm/leads/{pool.id}/").status_code, 404)

    def test_only_supervisors_reassign_and_only_admin_deletes(self):
        lead = self.lead(assigned_to=self.c1)
        self.assertEqual(client(self.c1).post(f"/api/crm/leads/{lead.id}/assign/", {"user_id": self.c2.id}, format="json").status_code, 403)
        r = client(self.manager).post(f"/api/crm/leads/{lead.id}/assign/", {"user_id": self.c2.id}, format="json")
        self.assertEqual(r.data["assigned_to"]["id"], self.c2.id)
        self.assertEqual(client(self.manager).delete(f"/api/crm/leads/{lead.id}/").status_code, 403)
        self.assertEqual(client(self.c2).delete(f"/api/crm/leads/{lead.id}/").status_code, 403)
        self.assertEqual(client(self.admin).delete(f"/api/crm/leads/{lead.id}/").status_code, 204)

    def test_confirmatrice_cannot_reach_admin_or_payment_areas(self):
        c = client(self.c1)
        for url in ("/api/users/", "/api/admin/dashboard/", "/api/payment/orders/review/", "/api/admin/inbox/", "/api/crm/team/", "/api/crm/export/"):
            self.assertEqual(c.get(url).status_code, 403, url)
        self.assertEqual(c.patch("/api/crm/settings/", {"auto_assign": False}, format="json").status_code, 403)
        self.assertEqual(c.patch("/api/users/me/", {"role": "admin"}, format="json").data["role"], "confirmatrice")


class PipelineTests(Base):
    def test_status_changes_keep_history_and_dates(self):
        lead = self.lead(assigned_to=self.c1)
        c = client(self.c1)
        c.patch(f"/api/crm/leads/{lead.id}/", {"status": "interested"}, format="json")
        r = c.patch(f"/api/crm/leads/{lead.id}/", {"status": "not_fit", "reason": "trop cher"}, format="json")
        lead.refresh_from_db()
        self.assertIsNotNone(lead.first_contacted_at)
        self.assertEqual(lead.not_fit_reason, "trop cher")
        moves = list(lead.activities.filter(kind="status").order_by("id").values_list("from_status", "to_status"))
        self.assertEqual(moves, [("new", "interested"), ("interested", "not_fit")])
        self.assertTrue(any(a["kind"] == "status" for a in r.data["activities"]))
        self.assertEqual(c.patch(f"/api/crm/leads/{lead.id}/", {"status": "won"}, format="json").status_code, 400)

    def test_callback_and_notes(self):
        lead = self.lead(assigned_to=self.c1)
        when = (timezone.now() + timedelta(days=1)).isoformat()
        r = client(self.c1).patch(f"/api/crm/leads/{lead.id}/", {"next_call_at": when}, format="json")
        self.assertEqual(r.data["status"], "callback")
        self.assertEqual(client(self.c1).post(f"/api/crm/leads/{lead.id}/notes/", {"text": ""}, format="json").status_code, 400)
        r = client(self.c1).post(f"/api/crm/leads/{lead.id}/notes/", {"kind": "call", "text": "ما ردّتش"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(LeadActivity.objects.filter(lead=lead, kind="call").exists())

    def test_manual_lead_by_confirmatrice_is_hers(self):
        r = client(self.c2).post("/api/crm/leads/", {"full_name": "DM Insta", "phone": "0550112233"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["assigned_to"]["id"], self.c2.id)
        self.assertIn("?ref=", r.data["checkout_link"])

    def test_edit_validates_phone(self):
        lead = self.lead(assigned_to=self.c1)
        self.assertEqual(client(self.c1).patch(f"/api/crm/leads/{lead.id}/", {"phone": "12"}, format="json").status_code, 400)


class StatsTests(Base):
    def test_team_numbers_and_own_view(self):
        self.lead(assigned_to=self.c1, status="confirmed", phone="0770000001", first_contacted_at=timezone.now())
        self.lead(assigned_to=self.c1, status="not_fit", phone="0770000002")
        self.lead(assigned_to=self.c2, status="new", phone="0770000003")
        data = client(self.manager).get("/api/crm/stats/").data
        self.assertEqual(data["totals"]["leads"], 3)
        rows = {r["id"]: r for r in data["agents"]}
        self.assertEqual((rows[self.c1.id]["leads"], rows[self.c1.id]["confirmed"], rows[self.c1.id]["confirm_rate"]), (2, 1, 50.0))
        self.assertIn("by_source", data)
        own = client(self.c1).get("/api/crm/stats/").data
        self.assertEqual([r["id"] for r in own["agents"]], [self.c1.id])
        self.assertEqual(own["totals"]["leads"], 2)
        self.assertNotIn("by_source", own)

    def test_export_is_formula_safe_and_supervisor_only(self):
        self.lead(full_name="=HYPERLINK(1)")
        self.assertEqual(client(self.c1).get("/api/crm/export/").status_code, 403)
        body = client(self.manager).get("/api/crm/export/").content.decode("utf-8")
        self.assertIn("'=HYPERLINK(1)", body)


class TeamTests(Base):
    def test_admin_creates_and_deactivates_a_confirmatrice(self):
        r = client(self.admin).post("/api/crm/team/", {"full_name": "Nesrine", "email": "nes@example.test",
                                                       "phone": "0555 11 22 33", "password": "Calls-2026-ok"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        nes = CustomUser.objects.get(email="nes@example.test")
        self.assertEqual((nes.role, nes.phone), ("confirmatrice", "0555112233"))
        self.assertTrue(nes.check_password("Calls-2026-ok"))
        self.assertEqual(client(self.manager).post("/api/crm/team/", {}, format="json").status_code, 403)
        self.assertEqual(client(self.admin).post("/api/crm/team/", {"full_name": "X", "email": "nes@example.test", "password": "123"}, format="json").status_code, 400)

        lead = self.lead(assigned_to=nes)
        r = client(self.admin).patch(f"/api/crm/team/{nes.id}/", {"is_active": False}, format="json")
        self.assertEqual(r.data["released"], 1)
        lead.refresh_from_db()
        self.assertIn(lead.assigned_to, (self.c1, self.c2))  # handed to an active confirmatrice

    def test_role_change_releases_leads(self):
        lead = self.lead(assigned_to=self.c1)
        client(self.admin).patch(f"/api/users/{self.c1.id}/role/", {"role": "student"}, format="json")
        lead.refresh_from_db()
        self.assertIsNone(lead.assigned_to)


@override_settings(MEDIA_ROOT=MEDIA)
class AttributionTests(Base):
    def setUp(self):
        super().setUp()
        PaymentSettings.objects.update_or_create(pk=1, defaults=dict(holder_name="Raouia", rip="00799999"))

    def order(self, user, **extra):
        receipt = SimpleUploadedFile("r.pdf", b"%PDF-1.4 r", content_type="application/pdf")
        r = client(user).post("/api/payment/orders/", {"item_type": "course", "item_id": self.course.id,
                                                       "receipt": receipt, **extra}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        return Payment.objects.get(pk=r.data["id"])

    def test_ref_link_counts_the_sale_for_the_confirmatrice(self):
        lead = self.lead(assigned_to=self.c1, status="interested")
        payment = self.order(self.student, lead_ref=lead.code.lower())
        self.assertEqual(payment.lead, lead)
        client(self.manager).post(f"/api/payment/orders/{payment.id}/approve/")
        lead.refresh_from_db()
        self.assertEqual((lead.status, lead.converted_user), ("confirmed", self.student))
        self.assertIsNotNone(lead.paid_at)
        rows = {r["id"]: r for r in client(self.manager).get("/api/crm/stats/").data["agents"]}
        self.assertEqual((rows[self.c1.id]["paid"], rows[self.c1.id]["revenue"]), (1, 15000.0))

    def test_phone_match_when_no_ref(self):
        self.student.phone = "+213 770 00 00 00"
        self.student.save()
        lead = self.lead(assigned_to=self.c2)
        payment = self.order(self.student)
        self.assertIsNone(payment.lead)
        client(self.admin).post(f"/api/payment/orders/{payment.id}/approve/")
        payment.refresh_from_db()
        self.assertEqual(payment.lead, lead)

    def test_unknown_ref_is_ignored(self):
        payment = self.order(self.student, lead_ref="NOPE1234")
        self.assertIsNone(payment.lead)


class HardeningTests(Base):
    def test_resubmission_cannot_overwrite_existing_details(self):
        client().post("/api/funnel/leads/", FORM, format="json")
        client().post("/api/funnel/leads/", {**FORM, "full_name": "Intruder", "wilaya": "Oran", "goal": ""}, format="json")
        lead = Lead.objects.get()
        self.assertEqual((lead.full_name, lead.wilaya), ("Sara Kaci", "Alger"))
        self.assertIn("Intruder", lead.activities.get(kind="resubmitted").text)

    def test_resubmission_fills_blanks(self):
        client().post("/api/funnel/leads/", {"full_name": "Sara", "phone": "0661234567"}, format="json")
        client().post("/api/funnel/leads/", {**FORM, "full_name": "Sara"}, format="json")
        self.assertEqual(Lead.objects.get().wilaya, "Alger")

    def test_stats_range_is_capped(self):
        r = client(self.manager).get("/api/crm/stats/?from=1900-01-01&to=2026-12-01")
        self.assertEqual(r.status_code, 200)
        self.assertLessEqual(len(r.data["daily"]), 367)

    def test_position_must_be_finite(self):
        lead = self.lead(assigned_to=self.c1)
        client(self.c1).patch(f"/api/crm/leads/{lead.id}/", {"position": "nan"}, format="json")
        lead.refresh_from_db()
        self.assertEqual(lead.position, 0)

    def test_staff_can_turn_on_2fa(self):
        for user in (self.c1, self.manager):
            self.assertEqual(client(user).get("/api/auth/2fa/").status_code, 200)
        self.assertEqual(client(self.student).get("/api/auth/2fa/").status_code, 403)

    def test_staff_cannot_sign_in_with_google(self):
        from unittest import mock
        from users import views as user_views
        self.manager.google_sub = "g-staff"
        self.manager.save()
        token_res = mock.Mock(ok=True)
        token_res.json.return_value = {"id_token": "tok"}
        claims = {"sub": "g-staff", "email": self.manager.email, "email_verified": True}
        with mock.patch.object(user_views.requests, "post", return_value=token_res), \
             mock.patch.object(user_views.google_id_token, "verify_oauth2_token", return_value=claims):
            r = APIClient().post("/api/auth/google/", {"code": "c"}, format="json")
        self.assertEqual(r.status_code, 403)
        # And an e-mail match never links Google to a staff account.
        claims = {"sub": "g-new", "email": self.c1.email, "email_verified": True}
        with mock.patch.object(user_views.requests, "post", return_value=token_res), \
             mock.patch.object(user_views.google_id_token, "verify_oauth2_token", return_value=claims):
            APIClient().post("/api/auth/google/", {"code": "c"}, format="json")
        self.c1.refresh_from_db()
        self.assertIsNone(self.c1.google_sub)

    def test_django_admin_off_by_default_in_production(self):
        from importlib import reload
        from django.conf import settings
        from django.urls import clear_url_caches
        import raouia_academy.urls as urls
        try:
            with override_settings(DJANGO_ADMIN_ENABLED=False):
                reload(urls)
                clear_url_caches()
                self.assertEqual(APIClient().get(f"/{settings.DJANGO_ADMIN_URL}login/").status_code, 404)
        finally:
            reload(urls)  # back to the routes of the real settings
            clear_url_caches()


class LeadOfferTests(Base):
    def test_funnel_lead_keeps_the_offer_and_link_preselects_it(self):
        client().post("/api/funnel/leads/", {**FORM, "offer": "coaching"}, format="json")
        lead = Lead.objects.get()
        self.assertEqual(lead.offer, "coaching")
        lead.assigned_to = self.c1
        lead.save()
        link = client(self.c1).get(f"/api/crm/leads/{lead.id}/").data["checkout_link"]
        self.assertTrue(link.endswith(f"?ref={lead.code}&offer=coaching"), link)

    def test_unknown_offer_is_dropped(self):
        client().post("/api/funnel/leads/", {**FORM, "offer": "vip"}, format="json")
        self.assertEqual(Lead.objects.get().offer, "")
