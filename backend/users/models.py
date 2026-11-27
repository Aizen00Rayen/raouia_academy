from django.contrib.auth.models import AbstractUser
from django.db import models

class CustomUser(AbstractUser):
    ROLE_CHOICES = (
        ('admin', 'Admin'),
        # Can only review payment orders (approve / reject receipts).
        ('manager', 'Manager'),
        ('teacher', 'Teacher'),
        ('student', 'Student'),
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    is_approved = models.BooleanField(default=False, help_text="Designates whether this user has been approved by the admin. Only relevant for teachers.")
    full_name = models.CharField(max_length=255, blank=True)
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True, help_text="Google account subject ID (sub claim).")
    phone = models.CharField(max_length=30, blank=True, verbose_name="Téléphone")
    certificate_name = models.CharField(max_length=255, blank=True, verbose_name="Nom sur le certificat")
    # Two-factor authentication (TOTP) for password logins (admins).
    totp_secret = models.CharField(max_length=64, blank=True, verbose_name="Secret 2FA")
    totp_enabled = models.BooleanField(default=False, verbose_name="2FA activée")
    totp_last_step = models.BigIntegerField(default=-1, verbose_name="Dernier pas 2FA utilisé")

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"


class TeacherProfile(models.Model):
    user = models.OneToOneField(
        CustomUser, on_delete=models.CASCADE,
        related_name='teacher_profile', verbose_name="Utilisateur"
    )
    photo = models.ImageField(
        upload_to='teacher_photos/', null=True, blank=True,
        verbose_name="Photo de profil"
    )
    bio = models.TextField(blank=True, verbose_name="Biographie")
    speciality = models.CharField(max_length=255, blank=True, verbose_name="Spécialité")
    linkedin = models.URLField(blank=True, verbose_name="LinkedIn")
    website = models.URLField(blank=True, verbose_name="Site web")
    phone = models.CharField(max_length=30, blank=True, verbose_name="Téléphone")

    class Meta:
        verbose_name = "Profil Formateur"
        verbose_name_plural = "Profils Formateurs"

    def __str__(self):
        return f"Profil de {self.user.username}"
