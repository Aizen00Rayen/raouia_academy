"""Leads from the funnel page and the confirmatrices' pipeline (docs/CRM_FUNNEL_PLAN.md)."""
import secrets
import string

from django.conf import settings
from django.db import models


def new_code() -> str:
    """Short, unguessable lead code used in checkout links (?ref=...)."""
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(8))


class Lead(models.Model):
    NEW, NO_ANSWER, CALLBACK, INTERESTED, CONFIRMED, NOT_FIT = (
        'new', 'no_answer', 'callback', 'interested', 'confirmed', 'not_fit')
    STATUS_CHOICES = [
        (NEW, 'Nouvelle'), (NO_ANSWER, 'Pas de réponse'), (CALLBACK, 'À rappeler'),
        (INTERESTED, 'Intéressée'), (CONFIRMED, 'Confirmée'), (NOT_FIT, 'Pas adaptée'),
    ]
    OPEN_STATUSES = (NEW, NO_ANSWER, CALLBACK, INTERESTED)

    LEVEL_CHOICES = [('beginner', 'Débutante'), ('basics', 'Bases'), ('pro', 'Professionnelle')]
    GOAL_CHOICES = [('self', 'Pour moi'), ('work', 'Pour travailler')]
    TIME_CHOICES = [('morning', 'Matin'), ('afternoon', 'Après-midi'), ('evening', 'Soir'), ('any', 'Peu importe')]
    SOURCE_CHOICES = [('funnel', 'Page funnel'), ('manual', 'Ajout manuel')]
    OFFER_CHOICES = [('course', 'Formation'), ('book', 'Formation + livre'), ('coaching', 'Formation + livre + accompagnement')]

    code = models.CharField(max_length=12, unique=True, default=new_code, editable=False)
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=10, db_index=True, help_text="Normalised 0XXXXXXXXX")
    email = models.EmailField(blank=True)
    wilaya = models.CharField(max_length=60, blank=True)
    level = models.CharField(max_length=10, choices=LEVEL_CHOICES, blank=True)
    goal = models.CharField(max_length=10, choices=GOAL_CHOICES, blank=True)
    best_time = models.CharField(max_length=10, choices=TIME_CHOICES, blank=True)
    offer = models.CharField(max_length=10, choices=OFFER_CHOICES, blank=True, help_text="Offer she is interested in")
    message = models.TextField(blank=True, max_length=1000)
    course = models.ForeignKey('courses.Training', on_delete=models.SET_NULL, null=True, blank=True, related_name='leads')

    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=NEW, db_index=True)
    position = models.FloatField(default=0, help_text="Order inside its board column")
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='crm_leads')
    assigned_at = models.DateTimeField(null=True, blank=True)
    next_call_at = models.DateTimeField(null=True, blank=True)
    not_fit_reason = models.CharField(max_length=255, blank=True)

    source = models.CharField(max_length=10, choices=SOURCE_CHOICES, default='funnel')
    utm_source = models.CharField(max_length=100, blank=True)
    utm_medium = models.CharField(max_length=100, blank=True)
    utm_campaign = models.CharField(max_length=150, blank=True)
    utm_content = models.CharField(max_length=150, blank=True)
    referrer = models.CharField(max_length=300, blank=True)

    first_contacted_at = models.DateTimeField(null=True, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    converted_user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                       related_name='converted_leads')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['position', '-created_at']
        verbose_name = 'Lead'

    def __str__(self):
        return f"{self.full_name} ({self.phone})"

    @property
    def is_open(self):
        return self.status in self.OPEN_STATUSES


class LeadActivity(models.Model):
    KIND_CHOICES = [(k, k) for k in ('created', 'resubmitted', 'status', 'note', 'call', 'whatsapp', 'assign', 'paid', 'edit')]
    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name='activities')
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    kind = models.CharField(max_length=12, choices=KIND_CHOICES)
    from_status = models.CharField(max_length=12, blank=True)
    to_status = models.CharField(max_length=12, blank=True)
    text = models.TextField(blank=True, max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at', '-id']


DEFAULT_TEMPLATE = (
    "السلام عليكم {name} 🌸\n"
    "معاك {agent} من أكاديمية راوية. هذا رابط التسجيل في دورة المكياج الاحترافي:\n{link}\n"
    "الدفع يكون بـ CCP ولا BaridiMob، وإذا عندك أي سؤال أنا هنا."
)


class CrmSettings(models.Model):
    """Singleton (pk=1)."""
    auto_assign = models.BooleanField(default=True)
    whatsapp_template = models.TextField(default=DEFAULT_TEMPLATE, max_length=1500)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
