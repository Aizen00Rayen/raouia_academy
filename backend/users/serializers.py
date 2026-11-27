import re

from rest_framework import serializers
from .models import CustomUser, TeacherProfile
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


USERNAME_RE = re.compile(r'^[a-zA-Z0-9_.]{3,30}$')
URL_SCHEMES = ('http://', 'https://')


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
    """Password-based login, reserved for admin accounts. Students and
    teachers authenticate via Google OAuth (see GoogleAuthView)."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['is_approved'] = user.is_approved
        return token

    def validate(self, attrs):
        data = super().validate(attrs)

        if self.user.role != 'admin':
            raise serializers.ValidationError('Veuillez vous connecter avec Google.')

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
