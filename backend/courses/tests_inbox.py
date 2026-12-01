"""Academy inbox (Raouia ↔ every member) and the admin dashboard numbers."""
from decimal import Decimal

from rest_framework.test import APIClient

from courses.models import Conversation, Enrollment, Message, Payment, VideoProgress
from courses.tests import SecurityBase, make_user


class InboxTests(SecurityBase):
    def test_student_writes_and_admin_answers(self):
        student = self.client_for(self.student)
        self.assertEqual(student.get("/api/inbox/").data["messages"], [])
        r = student.post("/api/inbox/", {"body": "  Salam, question sur la leçon 2  "}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["body"], "Salam, question sur la leçon 2")

        admin = self.client_for(self.admin)
        threads = admin.get("/api/admin/inbox/").data
        self.assertEqual(threads["unread"], 1)
        conv_id = threads["threads"][0]["id"]
        self.assertEqual(threads["threads"][0]["member"]["id"], self.student.id)

        thread = admin.get(f"/api/admin/inbox/{conv_id}/").data
        self.assertEqual(len(thread["messages"]), 1)
        self.assertEqual(admin.get("/api/admin/inbox/").data["unread"], 0)  # opening marks as read

        r = admin.post(f"/api/admin/inbox/{conv_id}/send/", {"body": "Wa alaykum salam"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(student.get("/api/inbox/unread/").data["unread"], 1)
        mine = student.get("/api/inbox/").data
        self.assertEqual(mine["messages"][-1]["author"], "Raouia Djendi")  # one voice, not the admin login
        self.assertTrue(mine["messages"][-1]["from_academy"])
        self.assertEqual(student.get("/api/inbox/unread/").data["unread"], 0)

    def test_admin_can_start_a_thread_with_anyone(self):
        admin = self.client_for(self.admin)
        r = admin.post("/api/admin/inbox/start/", {"user_id": self.other_student.id}, format="json")
        self.assertEqual(r.status_code, 201)
        again = admin.post("/api/admin/inbox/start/", {"user_id": self.other_student.id}, format="json")
        self.assertEqual((again.status_code, again.data["id"]), (200, r.data["id"]))
        self.assertEqual(admin.post("/api/admin/inbox/start/", {"user_id": self.admin.id}, format="json").status_code, 400)
        self.assertEqual(Conversation.objects.count(), 1)

    def test_members_only_see_their_own_thread(self):
        conv = Conversation.objects.create(member=self.student)
        Message.objects.create(conversation=conv, sender=self.student, body="private")
        other = self.client_for(self.other_student)
        self.assertEqual(other.get("/api/inbox/").data["messages"], [])
        for url in ("/api/admin/inbox/", f"/api/admin/inbox/{conv.id}/"):
            self.assertEqual(other.get(url).status_code, 403, url)
        self.assertEqual(other.post(f"/api/admin/inbox/{conv.id}/send/", {"body": "x"}, format="json").status_code, 403)
        self.assertEqual(APIClient().get("/api/inbox/").status_code, 401)

    def test_empty_and_oversized_messages_refused(self):
        c = self.client_for(self.student)
        self.assertEqual(c.post("/api/inbox/", {"body": "   "}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/inbox/", {"body": "x" * 4001}, format="json").status_code, 400)

    def test_search_threads(self):
        self.student.full_name = "Amina Benali"
        self.student.save()
        for user in (self.student, self.other_student):
            Conversation.objects.create(member=user)
        rows = self.client_for(self.admin).get("/api/admin/inbox/?q=amina").data["threads"]
        self.assertEqual([r["member"]["id"] for r in rows], [self.student.id])


class DashboardTests(SecurityBase):
    def test_admin_only(self):
        self.assertEqual(self.client_for(self.student).get("/api/admin/dashboard/").status_code, 403)

    def test_numbers(self):
        Payment.objects.create(user=self.student, item_type="course", item_id=self.course.id,
                               amount=Decimal("20000"), status=Payment.PAID, method=Payment.METHOD_CCP)
        Payment.objects.create(user=self.other_student, item_type="course", item_id=self.course.id,
                               amount=Decimal("20000"), status=Payment.PENDING, method=Payment.METHOD_CCP)
        Enrollment.objects.create(student=self.student, course=self.course, is_approved=True)
        VideoProgress.objects.create(student=self.student, video=self.video, is_completed=True)
        conv = Conversation.objects.create(member=self.other_student)
        Message.objects.create(conversation=conv, sender=self.other_student, body="?")

        data = self.client_for(self.admin).get("/api/admin/dashboard/").data
        k = data["kpis"]
        self.assertEqual(k["revenue_month"], 20000.0)
        self.assertEqual(k["pending_orders"], 1)
        self.assertEqual(k["unread_messages"], 1)
        self.assertEqual(k["completion_rate"], 100)
        self.assertEqual(len(data["revenue_daily"]), 30)
        self.assertEqual(data["revenue_daily"][-1]["revenue"], 20000.0)
        self.assertEqual(data["lesson_funnel"]["lessons"][0]["completed"], 1)
        self.assertEqual(data["recent_orders"][0]["status"], Payment.PENDING)
