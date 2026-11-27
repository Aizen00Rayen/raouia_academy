from django.db import models
from django.conf import settings

class Category(models.Model):
    name = models.CharField(max_length=255, unique=True, verbose_name="Nom de la catégorie")
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='subcategories', verbose_name="Catégorie Parente")

    class Meta:
        verbose_name = "Catégorie"
        verbose_name_plural = "Catégories"
        ordering = ['name']

    def __str__(self):
        return self.name

class Training(models.Model):
    STATUS_DRAFT    = 'draft'
    STATUS_PENDING  = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_CHOICES = [
        (STATUS_DRAFT,    'Brouillon'),
        (STATUS_PENDING,  'En attente de validation'),
        (STATUS_APPROVED, 'Approuvée'),
        (STATUS_REJECTED, 'Refusée'),
    ]

    title = models.CharField(max_length=255, verbose_name="Titre")
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True, related_name="courses", verbose_name="Catégorie")
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="taught_courses", verbose_name="Formateur")
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="submitted_courses", verbose_name="Soumis par")
    description = models.TextField(verbose_name="Description")
    price_dzd = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="Prix (DZD)")
    discount_percent = models.PositiveSmallIntegerField(default=0, verbose_name="Réduction expert (%)")
    admin_discount_percent = models.PositiveSmallIntegerField(default=0, verbose_name="Réduction admin (%)")
    start_date = models.DateField(verbose_name="Date de début", null=True, blank=True)
    duration = models.CharField(max_length=100, verbose_name="Durée", blank=True)
    cover_image = models.ImageField(upload_to='course_covers/', null=True, blank=True, verbose_name="Image de couverture")
    certificate_title = models.CharField(max_length=255, blank=True, verbose_name="Nom sur le certificat")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_APPROVED, verbose_name="Statut")
    rejection_reason = models.TextField(blank=True, verbose_name="Raison du refus")
    submitted_at = models.DateTimeField(null=True, blank=True, verbose_name="Soumis le")
    reviewed_at = models.DateTimeField(null=True, blank=True, verbose_name="Revu le")

    class Meta:
        verbose_name = "Formation"
        verbose_name_plural = "Formations"
        ordering = ['-submitted_at', 'start_date']

    def __str__(self):
        return f"{self.title} - {self.price_dzd} DZD"

class Module(models.Model):
    """A chapter of a course (e.g. "Préparation de la peau"). Lessons point to it;
    a course without modules simply shows its lessons as one list."""
    course = models.ForeignKey(Training, on_delete=models.CASCADE, related_name="modules", verbose_name="Formation")
    title = models.CharField(max_length=255, verbose_name="Titre du module")
    order = models.PositiveIntegerField(default=0, verbose_name="Ordre")

    class Meta:
        verbose_name = "Module"
        verbose_name_plural = "Modules"
        ordering = ['order', 'id']

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class CourseAttachment(models.Model):
    """A downloadable support (PDF) for enrolled students, e.g. Raouia's guide."""
    course = models.ForeignKey(Training, on_delete=models.CASCADE, related_name="attachments", verbose_name="Formation")
    title = models.CharField(max_length=255, verbose_name="Titre")
    file = models.FileField(upload_to='course_files/', verbose_name="Fichier PDF")
    order = models.PositiveIntegerField(default=0, verbose_name="Ordre")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Ajouté le")

    class Meta:
        verbose_name = "Support de cours"
        verbose_name_plural = "Supports de cours"
        ordering = ['order', 'id']

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class VideoLesson(models.Model):
    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'En attente'),
        (STATUS_APPROVED, 'Approuvée'),
        (STATUS_REJECTED, 'Refusée'),
    ]

    course = models.ForeignKey(Training, on_delete=models.CASCADE, related_name="videos", verbose_name="Formation")
    module = models.ForeignKey(Module, on_delete=models.SET_NULL, null=True, blank=True, related_name="lessons", verbose_name="Module")
    title = models.CharField(max_length=255, verbose_name="Titre de la vidéo")
    description = models.TextField(verbose_name="Description", blank=True, null=True)
    video_file = models.FileField(upload_to='course_videos/', verbose_name="Fichier Vidéo")
    duration_seconds = models.PositiveIntegerField(default=0, verbose_name="Durée en secondes")
    order = models.PositiveIntegerField(default=0, verbose_name="Ordre de lecture")
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default=STATUS_PENDING, verbose_name="Statut")
    is_free_preview = models.BooleanField(default=False, verbose_name="Vidéo d'aperçu gratuite")

    class Meta:
        verbose_name = "Leçon Vidéo"
        verbose_name_plural = "Leçons Vidéos"
        ordering = ['order']

    def __str__(self):
        return f"{self.course.title} - {self.title}"

class Enrollment(models.Model):
    student = models.ForeignKey('users.CustomUser', on_delete=models.CASCADE, related_name='enrollments', verbose_name="Étudiant")
    course = models.ForeignKey(Training, on_delete=models.CASCADE, related_name='enrollments', verbose_name="Formation")
    is_approved = models.BooleanField(default=False, verbose_name="Approuvée")
    enrolled_at = models.DateTimeField(auto_now_add=True, verbose_name="Date d'inscription")

    class Meta:
        verbose_name = "Inscription"
        verbose_name_plural = "Inscriptions"
        unique_together = ['student', 'course']

    def __str__(self):
        return f"{self.student.username} - {self.course.title} ({'Approuvée' if self.is_approved else 'En attente'})"

class VideoProgress(models.Model):
    student = models.ForeignKey('users.CustomUser', on_delete=models.CASCADE, related_name='video_progress', verbose_name="Étudiant")
    video = models.ForeignKey(VideoLesson, on_delete=models.CASCADE, related_name='progress', verbose_name="Vidéo")
    is_completed = models.BooleanField(default=False, verbose_name="Terminé")
    completed_at = models.DateTimeField(auto_now=True, verbose_name="Date de complétion")

    class Meta:
        verbose_name = "Progression Vidéo"
        verbose_name_plural = "Progressions Vidéos"
        unique_together = ['student', 'video']

    def __str__(self):
        return f"{self.student.username} - {self.video.title} ({'Terminé' if self.is_completed else 'En cours'})"

class CourseComment(models.Model):
    course = models.ForeignKey(Training, on_delete=models.CASCADE, related_name='comments', verbose_name="Formation")
    user = models.ForeignKey('users.CustomUser', on_delete=models.CASCADE, related_name='course_comments', verbose_name="Utilisateur")
    content = models.TextField(verbose_name="Commentaire")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Date de création")
    parent = models.ForeignKey(
        'self', on_delete=models.CASCADE, null=True, blank=True,
        related_name='replies', verbose_name="Réponse à"
    )
    is_read = models.BooleanField(default=False, verbose_name="Lu")

    class Meta:
        verbose_name = "Commentaire"
        verbose_name_plural = "Commentaires"
        ordering = ['-created_at']

    def __str__(self):
        return f"Commentaire de {self.user.username} sur {self.course.title}"


class Conversation(models.Model):
    """A chat thread between a student and a teacher."""
    student = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='student_conversations', verbose_name="Étudiant"
    )
    teacher = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='teacher_conversations', verbose_name="Formateur"
    )
    access_expires_at = models.DateTimeField(null=True, blank=True, verbose_name="Accès expire le")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Conversation"
        verbose_name_plural = "Conversations"
        unique_together = [['student', 'teacher']]
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.student.username} ↔ {self.teacher.username}"


class Message(models.Model):
    """A single message in a Conversation."""
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE,
        related_name='messages', verbose_name="Conversation"
    )
    sender = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='chat_messages', verbose_name="Expéditeur"
    )
    body = models.TextField(verbose_name="Message")
    sent_at = models.DateTimeField(auto_now_add=True)
    is_read = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Message"
        verbose_name_plural = "Messages"
        ordering = ['sent_at']

    def __str__(self):
        return f"{self.sender.username}: {self.body[:40]}"


class Book(models.Model):
    title = models.CharField(max_length=255, verbose_name="Titre")
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="books", verbose_name="Catégorie"
    )
    description = models.TextField(verbose_name="Description", blank=True)
    author = models.CharField(max_length=255, blank=True, verbose_name="Auteur")
    price_dzd = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="Prix (DZD)")
    discount_percent = models.PositiveSmallIntegerField(default=0, verbose_name="Réduction expert (%)")
    admin_discount_percent = models.PositiveSmallIntegerField(default=0, verbose_name="Réduction admin (%)")
    cover_image = models.ImageField(
        upload_to='book_covers/', null=True, blank=True, verbose_name="Image de couverture"
    )
    book_file = models.FileField(
        upload_to='book_files/', null=True, blank=True, verbose_name="Fichier PDF"
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Date de création")

    class Meta:
        verbose_name = "Livre"
        verbose_name_plural = "Livres"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} - {self.price_dzd} DZD"


class Payment(models.Model):
    """An order for a course (or book). Today it is paid by CCP / BaridiMob: the
    buyer uploads the transfer receipt, an admin or manager checks it and approves
    (access opens) or rejects it with a reason. Older rows may come from Paypart."""
    PENDING = 'pending'
    PAID = 'paid'
    FAILED = 'failed'
    CANCELED = 'canceled'
    REJECTED = 'rejected'
    STATUS_CHOICES = [
        (PENDING, 'En attente de vérification'),
        (PAID, 'Payé'),
        (FAILED, 'Échoué'),
        (CANCELED, 'Annulé'),
        (REJECTED, 'Refusé'),
    ]
    METHOD_CCP = 'ccp'
    METHOD_PAYPART = 'paypart'
    METHOD_CHOICES = [
        (METHOD_CCP, 'CCP / BaridiMob'),
        (METHOD_PAYPART, 'Paypart (ancien)'),
    ]
    TYPE_COURSE = 'course'
    TYPE_BOOK = 'book'
    TYPE_CONVERSATION = 'conversation'
    TYPE_CHOICES = [
        (TYPE_COURSE, 'Formation'),
        (TYPE_BOOK, 'Livre'),
        (TYPE_CONVERSATION, 'Abonnement Messagerie'),
    ]

    user = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='payments', verbose_name="Utilisateur"
    )
    item_type = models.CharField(max_length=20, choices=TYPE_CHOICES, verbose_name="Type")
    method = models.CharField(max_length=10, choices=METHOD_CHOICES, default=METHOD_CCP, verbose_name="Moyen de paiement")
    receipt = models.FileField(upload_to='payment_receipts/', null=True, blank=True, verbose_name="Reçu de paiement")
    payer_note = models.CharField(max_length=255, blank=True, verbose_name="Note de l'acheteuse")
    rejection_reason = models.CharField(max_length=500, blank=True, verbose_name="Raison du refus")
    reviewed_by = models.ForeignKey(
        'users.CustomUser', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reviewed_payments', verbose_name="Vérifié par"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True, verbose_name="Vérifié le")
    item_id = models.IntegerField(verbose_name="ID de l'article")
    # Paypart fields
    paypart_invitation_uuid = models.CharField(max_length=255, blank=True, verbose_name="UUID Invitation Paypart")
    redirection_tag = models.CharField(max_length=50, unique=True, null=True, blank=True, verbose_name="Tag de redirection")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=PENDING, verbose_name="Statut")
    amount = models.DecimalField(max_digits=12, decimal_places=2, verbose_name="Montant (DZD)")
    # Delivery info
    delivery_wilaya = models.CharField(max_length=100, blank=True, verbose_name="Wilaya")
    delivery_commune = models.CharField(max_length=100, blank=True, verbose_name="Commune")
    delivery_place = models.CharField(max_length=255, blank=True, verbose_name="Adresse")
    # Coupon applied at checkout; its use is only counted once the payment is paid.
    coupon = models.ForeignKey(
        'Coupon', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='payments', verbose_name="Coupon"
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Créé le")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="Mis à jour le")

    class Meta:
        verbose_name = "Paiement"
        verbose_name_plural = "Paiements"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.item_type} #{self.item_id} - {self.status}"


class PaymentSettings(models.Model):
    """Where buyers send CCP / BaridiMob transfers. One row, edited by the admin."""
    holder_name = models.CharField(max_length=120, blank=True, verbose_name="Titulaire du compte")
    ccp_account = models.CharField(max_length=20, blank=True, verbose_name="N° de compte CCP")
    ccp_key = models.CharField(max_length=4, blank=True, verbose_name="Clé CCP")
    rip = models.CharField(max_length=30, blank=True, verbose_name="RIP (BaridiMob)")
    instructions = models.TextField(blank=True, verbose_name="Instructions supplémentaires")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Coordonnées de paiement"
        verbose_name_plural = "Coordonnées de paiement"

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    @property
    def is_configured(self):
        return bool(self.holder_name and (self.rip or self.ccp_account))

    def __str__(self):
        return "Coordonnées CCP / BaridiMob"


class BookPurchase(models.Model):
    """Tracks confirmed book purchases after successful payment."""
    user = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='book_purchases', verbose_name="Utilisateur"
    )
    book = models.ForeignKey(
        Book, on_delete=models.CASCADE,
        related_name='purchases', verbose_name="Livre"
    )
    purchased_at = models.DateTimeField(auto_now_add=True, verbose_name="Acheté le")

    class Meta:
        verbose_name = "Achat de Livre"
        verbose_name_plural = "Achats de Livres"
        unique_together = [['user', 'book']]
        ordering = ['-purchased_at']

    def __str__(self):
        return f"{self.user.username} - {self.book.title}"


class Coupon(models.Model):
    """A discount coupon that can be applied at checkout."""
    SCOPE_ALL    = 'all'
    SCOPE_COURSE = 'course'
    SCOPE_BOOK   = 'book'
    SCOPE_CHOICES = [
        (SCOPE_ALL,    'Tous'),
        (SCOPE_COURSE, 'Formations uniquement'),
        (SCOPE_BOOK,   'Livres uniquement'),
    ]

    code            = models.CharField(max_length=50, unique=True, verbose_name="Code promo")
    description     = models.CharField(max_length=255, blank=True, verbose_name="Description")
    discount_percent= models.PositiveSmallIntegerField(verbose_name="Réduction (%)")
    scope           = models.CharField(max_length=10, choices=SCOPE_CHOICES, default=SCOPE_ALL, verbose_name="Applicable à")
    valid_from      = models.DateTimeField(verbose_name="Valide à partir de")
    valid_until     = models.DateTimeField(verbose_name="Valide jusqu'au")
    max_uses        = models.PositiveIntegerField(default=0, verbose_name="Utilisations max (0 = illimité)")
    used_count      = models.PositiveIntegerField(default=0, verbose_name="Nbr utilisations")
    is_active       = models.BooleanField(default=True, verbose_name="Actif")
    created_at      = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Coupon"
        verbose_name_plural = "Coupons"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.code} – {self.discount_percent}% ({self.scope})"

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def is_valid(self, item_type: str = None) -> tuple[bool, str]:
        """Returns (True, '') if coupon is usable, else (False, reason)."""
        from django.utils import timezone
        now = timezone.now()
        if not self.is_active:
            return False, "Ce coupon est inactif."
        if now < self.valid_from:
            return False, "Ce coupon n'est pas encore valide."
        if now > self.valid_until:
            return False, "Ce coupon a expiré."
        if self.max_uses > 0 and self.used_count >= self.max_uses:
            return False, "Ce coupon a atteint sa limite d'utilisations."
        if item_type and self.scope != self.SCOPE_ALL:
            if self.scope != item_type:
                return False, f"Ce coupon n'est pas applicable à ce type d'article."
        return True, ""


class Complaint(models.Model):
    """A complaint filed by a student against a teacher."""
    student = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='filed_complaints', verbose_name="Étudiant"
    )
    teacher = models.ForeignKey(
        'users.CustomUser', on_delete=models.CASCADE,
        related_name='complaints_received', verbose_name="Formateur"
    )
    reason = models.TextField(verbose_name="Raison de la réclamation")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Créée le")
    is_resolved = models.BooleanField(default=False, verbose_name="Résolue")

    class Meta:
        verbose_name = "Réclamation"
        verbose_name_plural = "Réclamations"
        ordering = ['-created_at']

    def __str__(self):
        return f"Réclamation de {self.student.username} contre {self.teacher.username}"


class AuditLog(models.Model):
    """Append-only record of sensitive actions (grants, approvals, deletions,
    coupon changes, refused payments). Written by courses.audit.audit()."""
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='audit_entries', verbose_name="Auteur"
    )
    actor_username = models.CharField(max_length=150, blank=True, verbose_name="Nom d'utilisateur")
    action = models.CharField(max_length=64, db_index=True, verbose_name="Action")
    target_type = models.CharField(max_length=64, blank=True, verbose_name="Type de cible")
    target_id = models.CharField(max_length=64, blank=True, verbose_name="ID de la cible")
    details = models.JSONField(default=dict, blank=True, verbose_name="Détails")
    ip_address = models.GenericIPAddressField(null=True, blank=True, verbose_name="Adresse IP")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Date")

    class Meta:
        verbose_name = "Journal d'audit"
        verbose_name_plural = "Journal d'audit"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.actor_username} {self.action} {self.target_type}#{self.target_id}"
