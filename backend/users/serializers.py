import re

from rest_framework import serializers
from .models import CustomUser, TeacherProfile
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


USERNAME_RE = re.compile(r'^[a-zA-Z0-9_.]{3,30}$')
URL_SCHEMES = ('http://', 'https://')


class RegisterSerializer(serializers.Serializer):
    """Sign-up with e-mail and password (students only)."""
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField(max_length=254)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate_full_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Le nom complet est requis.")
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if CustomUser.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet e-mail. Connectez-vous ou réinitialisez le mot de passe.")
        return value

    def validate_phone(self, value):
        value = (value or '').strip()
        if value and not re.fullmatch(r'[0-9+()\s.-]{6,30}', value):
            raise serializers.ValidationError("Numéro de téléphone invalide.")
        return value

    def validate(self, attrs):
        from django.contrib.auth.password_validation import validate_password
        candidate = CustomUser(email=attrs['email'], full_name=attrs['full_name'])
        try:
            validate_password(attrs['password'], user=candidate)
        except Exception as exc:  # django ValidationError -> DRF error on the field
            raise serializers.ValidationError({'password': list(getattr(exc, 'messages', [str(exc)]))})
        return attrs


def username_from_email(email):
    """A free username derived from the e-mail's local part (e.g. sara.m, sara.m2)."""
    base = re.sub(r'[^a-z0-9_.]', '', email.split('@')[0].lower())[:24] or 'user'
    if len(base) < 3:
        base = (base + 'user')[:24]
    candidate, n = base, 1
    while CustomUser.objects.filter(username__iexact=candidate).exists():
        n += 1
        candidate = f"{base}{n}"
    return candidate


class UserSerializer(serializers.ModelSerializer):
    """Profile serializer. Privilege fields are read-only: a user can never
    change their own role, approval state or (Google-linked) email."""

    class Meta:
        model = CustomUser
        fields = ('id', 'username', 'email', 'full_name', 'phone', 'certificate_name', 'role', 'is_approved', 'date_joined', 'totp_enabled')
        read_only_fields = ('id', 'email', 'role', 'is_approved', 'date_joined', 'totp_enabled')
        extra_kwargs = {
            'full_name': {'max_length': 255},
            'phone': {'max_length': 30},
            'certificate_name': {'max_length': 255},
        }

    def validate_username(self, value):
        value = value.strip()
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError("Nom d'utilisateur invalide (3 à 30 caractères : lettres, chiffres, _ ou .).")
        qs = CustomUser.objects.filter(username__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Ce nom d'utilisateur est déjà pris.")
        return value

    def validate_phone(self, value):
        value = value.strip()
        if value and not re.fullmatch(r'[0-9+()\s.-]{6,30}', value):
            raise serializers.ValidationError("Numéro de téléphone invalide.")
        return value


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Password login for every account (students can also use Google, see
    GoogleAuthView). The identifier may be the username or the e-mail address.
    Admins with 2FA enabled must also send a TOTP code."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['is_approved'] = user.is_approved
        return token

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or '').strip()
        lookup = {'email__iexact': identifier} if '@' in identifier else {'username__iexact': identifier}
        match = CustomUser.objects.filter(**lookup).only('username').first() if identifier else None
        if match is not None:
            attrs[self.username_field] = match.username
        from rest_framework.exceptions import AuthenticationFailed
        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            raise AuthenticationFailed('Identifiant ou mot de passe incorrect.', 'no_active_account')

        # Second factor: a TOTP code is required once the admin has enabled 2FA.
        if self.user.totp_enabled:
            from .totp import verify
            code = str(self.initial_data.get('otp', '') or '')
            if not code:
                raise serializers.ValidationError({'otp_required': True, 'detail': 'Code de vérification requis.'})
            step = verify(self.user.totp_secret, code, last_step=self.user.totp_last_step)
            if step is None:
                raise serializers.ValidationError({'otp_required': True, 'detail': 'Code de vérification invalide.'})
            self.user.totp_last_step = step
            self.user.save(update_fields=['totp_last_step'])

        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'email': self.user.email,
            'full_name': self.user.full_name,
            'role': self.user.role,
            'is_approved': self.user.is_approved
        }
        return data


class TeacherProfileSerializer(serializers.ModelSerializer):
    # Read-only user info — sourced from the related user object
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    user_id = serializers.IntegerField(source='user.id', read_only=True)

    # Writable user fields — handled separately in the view but included for
    # display purposes; we mark allow_blank so they never fail validation.
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    # URLFields with lax validation so http:// is not strictly required
    linkedin = serializers.CharField(required=False, allow_blank=True, default='')
    website = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = TeacherProfile
        fields = [
            'id', 'user_id', 'username', 'email',
            'first_name', 'last_name',
            'photo', 'bio', 'speciality',
            'linkedin', 'website', 'phone'
        ]

    def _validate_url(self, value):
        value = (value or '').strip()
        if not value:
            return ''
        if not value.lower().startswith(URL_SCHEMES):
            value = 'https://' + value
        # Only http(s) links are allowed: blocks javascript:/data: links (stored XSS).
        from django.core.validators import URLValidator
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            URLValidator(schemes=['http', 'https'])(value)
        except DjangoValidationError:
            raise serializers.ValidationError("Lien invalide (http:// ou https:// uniquement).")
        return value[:500]

    def validate_photo(self, f):
        from courses.upload_validation import validate_image
        return validate_image(f)

    def validate_linkedin(self, value):
        return self._validate_url(value)

    def validate_website(self, value):
        return self._validate_url(value)

    def to_representation(self, instance):
        """Inject first_name and last_name from the related User on read."""
        data = super().to_representation(instance)
        data['first_name'] = instance.user.first_name
        data['last_name'] = instance.user.last_name
        # Return absolute URL for photo
        request = self.context.get('request')
        if data.get('photo') and request:
            data['photo'] = request.build_absolute_uri(instance.photo.url) if instance.photo else None
        return data

    def update(self, instance, validated_data):
        # Pop user-level fields so they don't hit TeacherProfile.save()
        validated_data.pop('first_name', None)
        validated_data.pop('last_name', None)
        return super().update(instance, validated_data)
