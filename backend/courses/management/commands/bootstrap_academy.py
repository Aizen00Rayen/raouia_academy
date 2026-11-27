"""One-time setup of a fresh Raouia Academy server. Safe to run again.

    python manage.py bootstrap_academy --admin-email you@example.com

Creates or updates:
  * the admin account (password asked at a hidden prompt, or read from the
    DJANGO_ADMIN_PASSWORD environment variable with --no-input);
  * Raouia's instructor account (no password: she works through the admin);
  * the flagship course as a DRAFT (not public) with its three modules, unless
    a course with the same title exists. Lessons are added from the admin
    dashboard because each one needs its video file;
  * the CCP / BaridiMob settings row (filled in from the admin "Orders" tab).
"""
import getpass
import os
from decimal import Decimal

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from courses.models import Module, PaymentSettings, Training
from users.models import CustomUser

COURSE_TITLE = "دورة راوية الاونلاين لتعليم المكياج الاحترافي"
COURSE_DESCRIPTION = (
    "دورة مكياج احترافية أونلاين من صالون راوية: 8 دروس مسجّلة بجودة عالية (حوالي 7 ساعات)، "
    "4 لوكات مختلفة على البشرات الأكثر شيوعًا في الجزائر (البيضاء، الخمرية والسمراء)، "
    "شرح المنتجات التي تستعملها راوية، دليل راوية النظري PDF، وشهادة مشاركة موقّعة ومختومة من صالون راوية."
)
MODULES = ["تجهيز البشرة والفونديشن", "لوكات العيون", "البشرة الخمرية والسمراء"]


class Command(BaseCommand):
    help = "Create the admin, Raouia's instructor account and the draft flagship course."

    def add_arguments(self, parser):
        parser.add_argument("--admin-username", default="admin")
        parser.add_argument("--admin-email", required=True)
        parser.add_argument("--raouia-email", default="contact@raouia.makeup")
        parser.add_argument("--price", type=Decimal, default=None,
                            help="Course price in DZD (min 1000). Can also be set later in the admin.")
        parser.add_argument("--no-input", action="store_true",
                            help="Read the admin password from DJANGO_ADMIN_PASSWORD instead of prompting.")

    def _admin_password(self, options, user):
        if options["no_input"]:
            password = os.environ.get("DJANGO_ADMIN_PASSWORD", "")
            if not password:
                raise CommandError("DJANGO_ADMIN_PASSWORD is not set.")
        else:
            password = getpass.getpass("Admin password: ")
            if password != getpass.getpass("Admin password (again): "):
                raise CommandError("The two passwords do not match.")
        try:
            validate_password(password, user=user)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages))
        return password

    @transaction.atomic
    def handle(self, *args, **options):
        # Admin
        admin = CustomUser.objects.filter(username=options["admin_username"]).first()
        created_admin = admin is None
        if admin is None:
            admin = CustomUser(username=options["admin_username"])
        admin.email = options["admin_email"]
        admin.role = "admin"
        admin.is_approved = True
        admin.is_staff = True
        admin.is_superuser = True
        if created_admin or not admin.has_usable_password():
            admin.set_password(self._admin_password(options, admin))
        admin.save()
        self.stdout.write(f"Admin {'created' if created_admin else 'updated'}: {admin.username}"
                          + ("" if created_admin else " (password unchanged)"))

        # Raouia, the instructor shown on the course page and certificate
        raouia, created = CustomUser.objects.get_or_create(
            username="raouia",
            defaults=dict(email=options["raouia_email"], role="teacher", is_approved=True, full_name="Raouia Djendi"),
        )
        if created:
            raouia.set_unusable_password()
            raouia.save()
        self.stdout.write(f"Instructor {'created' if created else 'already there'}: {raouia.full_name or raouia.username}")

        # Flagship course, as a draft until its lessons and price are ready
        course = Training.objects.filter(title=COURSE_TITLE).first()
        if course is None:
            price = options["price"] if options["price"] is not None else Decimal("1000")
            if price < 1000:
                raise CommandError("The price must be at least 1000 DZD.")
            course = Training.objects.create(
                title=COURSE_TITLE, description=COURSE_DESCRIPTION, price_dzd=price,
                teacher=raouia, submitted_by=admin, status=Training.STATUS_DRAFT,
                duration="7 h", certificate_title=COURSE_TITLE,
            )
            for i, title in enumerate(MODULES, 1):
                Module.objects.create(course=course, title=title, order=i)
            note = "" if options["price"] is not None else " (placeholder price 1000 DZD: set the real one in the admin)"
            self.stdout.write(f"Course created as DRAFT #{course.id}{note}")
        else:
            self.stdout.write(f"Course already there: #{course.id} ({course.status})")

        PaymentSettings.load()
        self.stdout.write(self.style.SUCCESS(
            "Done. Next: admin dashboard → Orders (CCP details), Courses (upload the 8 lessons, "
            "the PDF guide, set the price, then publish)."
        ))
