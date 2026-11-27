import re

import requests
from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView
from django.http import JsonResponse
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .models import CustomUser, TeacherProfile
from brand.models import BrandRequest
from courses.models import Training, Enrollment, VideoProgress, BookPurchase, Payment
from courses.serializers import TrainingSerializer
from courses.permissions import IsAdmin
import logging

logger = logging.getLogger(__name__)
from .serializers import CustomTokenObtainPairSerializer, UserSerializer, TeacherProfileSerializer

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
USERNAME_RE = re.compile(r'^[a-zA-Z0-9_.]{3,30}$')


def _user_payload(user):
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'full_name': user.full_name,
        'role': user.role,
        'is_approved': user.is_approved,
    }


REFRESH_COOKIE = 'bq_refresh'


def set_refresh_cookie(response, refresh_token):
    """The refresh token lives only in an HttpOnly cookie (unreadable by
    JavaScript, so an XSS bug can't steal it), sent only to /api/auth/ and
    never cross-site. The access token (15 min) is returned in the body."""
    from django.conf import settings as dj
    response.set_cookie(
        REFRESH_COOKIE, refresh_token,
        max_age=int(dj.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
        httponly=True, secure=not dj.DEBUG, samesite='Strict', path='/api/auth/',
    )
    return response


def move_refresh_to_cookie(response):
    """Strip `refresh` from a token response body and set it as the cookie."""
    data = getattr(response, 'data', None)
    if isinstance(data, dict) and data.get('refresh'):
        set_refresh_cookie(response, data.pop('refresh'))
    return response


def _tokens_for(user):
    refresh = RefreshToken.for_user(user)
    refresh['role'] = user.role
    refresh['is_approved'] = user.is_approved
    return {'refresh': str(refresh), 'access': str(refresh.access_token)}


def axes_lockout_response(request, credentials, *args, **kwargs):
    """Returned by django-axes when a username/IP pair is locked out."""
    logger.warning("SECURITY login lockout: username=%s", (credentials or {}).get('username'))
    return JsonResponse(
        {'detail': 'Trop de tentatives de connexion. Réessayez dans une heure.'},
        status=429,
    )


class TwoFactorView(APIView):
    """Admin TOTP management.
    GET            -> {enabled}
    POST setup     -> new pending secret + otpauth URI (not active until confirmed)
    POST enable    -> {code} confirms the pending secret and turns 2FA on
    POST disable   -> {code} turns 2FA off (requires a valid current code)
    """
    permission_classes = (IsAdmin,)
    throttle_scope = 'login'

    def get(self, request, action=None):
        return Response({'enabled': request.user.totp_enabled})

    def post(self, request, action=None):
        from courses.audit import audit
        from .totp import new_secret, provisioning_uri, verify
        user = request.user
        if action == 'setup':
            if user.totp_enabled:
                return Response({'detail': 'La 2FA est déjà activée.'}, status=status.HTTP_400_BAD_REQUEST)
            user.totp_secret = new_secret()
            user.save(update_fields=['totp_secret'])
            return Response({'secret': user.totp_secret,
                             'otpauth_uri': provisioning_uri(user.totp_secret, user.username)})
        code = str(request.data.get('code', '') or '')
        step = verify(user.totp_secret, code, last_step=user.totp_last_step)
        if step is None:
            return Response({'detail': 'Code invalide.'}, status=status.HTTP_400_BAD_REQUEST)
        if action == 'enable':
            user.totp_enabled, user.totp_last_step = True, step
            user.save(update_fields=['totp_enabled', 'totp_last_step'])
            audit(request, 'user.2fa_enabled', user)
            return Response({'enabled': True})
        if action == 'disable':
            user.totp_enabled, user.totp_secret, user.totp_last_step = False, '', step
            user.save(update_fields=['totp_enabled', 'totp_secret', 'totp_last_step'])
            audit(request, 'user.2fa_disabled', user)
            return Response({'enabled': False})
        return Response(status=status.HTTP_404_NOT_FOUND)


class HealthView(APIView):
    """Liveness probe for the container healthcheck (no data, no auth)."""
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = ()

    def get(self, request):
        return Response({'status': 'ok'})


class ThrottledTokenRefreshView(TokenRefreshView):
    """Refresh from the HttpOnly cookie (or, for sessions created before the
    cookie existed, from the request body), rotating the cookie."""
    throttle_scope = 'token_refresh'

    def post(self, request, *args, **kwargs):
        token = request.data.get('refresh') or request.COOKIES.get(REFRESH_COOKIE)
        if not token:
            return Response({'detail': 'Session expirée.'}, status=status.HTTP_401_UNAUTHORIZED)
        serializer = self.get_serializer(data={'refresh': token})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, InvalidToken):
            response = Response({'detail': 'Session expirée.'}, status=status.HTTP_401_UNAUTHORIZED)
            response.delete_cookie(REFRESH_COOKIE, path='/api/auth/')
            return response
        return move_refresh_to_cookie(Response(dict(serializer.validated_data), status=status.HTTP_200_OK))


class LogoutView(APIView):
    """Blacklists the refresh token so it can't be reused after logout."""
    permission_classes = (AllowAny,)
    throttle_scope = 'token_refresh'

    def post(self, request):
        for refresh in (request.data.get('refresh'), request.COOKIES.get(REFRESH_COOKIE)):
            if isinstance(refresh, str) and refresh:
                try:
                    RefreshToken(refresh).blacklist()
                except TokenError:
                    pass  # already invalid/expired: nothing to revoke
        response = Response(status=status.HTTP_205_RESET_CONTENT)
        response.delete_cookie(REFRESH_COOKIE, path='/api/auth/')
        return response


class GoogleAuthView(APIView):
    """Handles both sign-up and sign-in with Google for students and teachers.

    The frontend obtains a one-time authorization `code` via the popup
    auth-code flow (redirect_uri='postmessage') and posts it here along
    with registration details, used only the first time an account is
    created for a given Google account.
    """
    permission_classes = (AllowAny,)
    throttle_scope = 'google_auth'

    def post(self, request):
        code = request.data.get('code')
        if not code:
            return Response({'detail': 'Code Google manquant.'}, status=status.HTTP_400_BAD_REQUEST)

        if not isinstance(code, str) or len(code) > 2048:
            return Response({'detail': 'Code Google invalide.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token_res = requests.post(GOOGLE_TOKEN_URL, data={
                'code': code,
                'client_id': settings.GOOGLE_OAUTH_CLIENT_ID,
                'client_secret': settings.GOOGLE_OAUTH_CLIENT_SECRET,
                'redirect_uri': 'postmessage',
                'grant_type': 'authorization_code',
            }, timeout=10)
        except requests.RequestException:
            return Response({'detail': "Google est injoignable, réessayez."}, status=status.HTTP_502_BAD_GATEWAY)
        if not token_res.ok:
            return Response({'detail': "Échec de l'authentification Google."}, status=status.HTTP_400_BAD_REQUEST)

        id_token_value = token_res.json().get('id_token')
        if not id_token_value:
            return Response({'detail': "Échec de l'authentification Google."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            claims = google_id_token.verify_oauth2_token(
                id_token_value, google_requests.Request(), settings.GOOGLE_OAUTH_CLIENT_ID
            )
        except ValueError:
            return Response({'detail': 'Jeton Google invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        if not claims.get('email_verified', False):
            return Response({'detail': 'Adresse Gmail non vérifiée.'}, status=status.HTTP_400_BAD_REQUEST)

        google_sub = claims['sub']
        email = claims['email']

        username = str(request.data.get('username') or '').strip()
        full_name = str(request.data.get('full_name') or '').strip()[:255]
        requested_role = request.data.get('role') if request.data.get('role') in ('student', 'teacher') else None
        if requested_role == 'teacher' and not settings.ALLOW_TEACHER_SIGNUP:
            requested_role = None  # single-instructor academy: everyone signs up as a student
        is_registration_attempt = bool(username or full_name)

        user = CustomUser.objects.filter(google_sub=google_sub).first()
        if user is None:
            user = CustomUser.objects.filter(email=email).exclude(role='admin').first()
            if user is not None:
                user.google_sub = google_sub
                user.save(update_fields=['google_sub'])

        if user is None:
            if not is_registration_attempt:
                # Plain login attempt (no registration details supplied) for an unknown account.
                return Response(
                    {'detail': "Aucun compte n'est associé à ce compte Google. Veuillez vous inscrire."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            # First time we see this Google account: register a new user.
            if not full_name:
                return Response({'detail': 'Le nom complet est requis.'}, status=status.HTTP_400_BAD_REQUEST)
            if not USERNAME_RE.match(username):
                return Response({'detail': "Nom d'utilisateur invalide (3 à 30 caractères alphanumériques)."}, status=status.HTTP_400_BAD_REQUEST)
            if CustomUser.objects.filter(username__iexact=username).exists():
                return Response({'detail': "Ce nom d'utilisateur est déjà pris."}, status=status.HTTP_400_BAD_REQUEST)

            role = requested_role or 'student'
            user = CustomUser(
                username=username,
                email=email,
                full_name=full_name,
                role=role,
                google_sub=google_sub,
                # Students get instant access; teachers still require admin approval.
                is_approved=(role != 'teacher'),
            )
            user.set_unusable_password()
            user.save()
        elif is_registration_attempt and requested_role == 'teacher' and user.role != 'teacher':
            # An existing (e.g. pre-Google-OAuth) account explicitly asking to become a
            # teacher on the register form. Promote it rather than silently keeping the
            # old role — it still needs admin approval like any new teacher signup.
            user.role = 'teacher'
            user.is_approved = False
            if full_name:
                user.full_name = full_name
            user.save(update_fields=['role', 'is_approved', 'full_name'])

        if not user.is_approved:
            return Response({
                'pending_approval': True,
                'detail': 'Votre compte formateur est en attente de validation par un administrateur.',
                'user': _user_payload(user),
            }, status=status.HTTP_200_OK)

        data = _tokens_for(user)
        data['user'] = _user_payload(user)
        return move_refresh_to_cookie(Response(data, status=status.HTTP_200_OK))


class UserMeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = (IsAuthenticated,)

    def get_object(self):
        return self.request.user

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        return move_refresh_to_cookie(super().post(request, *args, **kwargs))

class PendingUsersView(generics.ListAPIView):
    permission_classes = (IsAdmin,)
    serializer_class = UserSerializer

    def get_queryset(self):
        # Only teachers require admin approval; students get instant access.
        return CustomUser.objects.filter(is_approved=False, role='teacher')

class ApproveUserView(generics.UpdateAPIView):
    permission_classes = (IsAdmin,)
    queryset = CustomUser.objects.all()
    serializer_class = UserSerializer

    def update(self, request, *args, **kwargs):
        user = self.get_object()
        user.is_approved = True
        user.save(update_fields=['is_approved'])
        from courses.audit import audit
        audit(request, 'user.approve', user, role=user.role)
        return Response({"status": "User approved", "user_id": user.id})

class AllUsersView(generics.ListAPIView):
    permission_classes = (IsAdmin,)
    serializer_class = UserSerializer

    def get_queryset(self):
        return CustomUser.objects.exclude(id=self.request.user.id)

class DeleteUserView(generics.DestroyAPIView):
    permission_classes = (IsAdmin,)
    queryset = CustomUser.objects.all()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk:
            return Response({"detail": "Vous ne pouvez pas supprimer votre propre compte."}, status=status.HTTP_400_BAD_REQUEST)
        from courses.audit import audit
        audit(request, 'user.delete', instance, username=instance.username, role=instance.role)
        try:
            self.perform_destroy(instance)
        except Exception:
            # Never leak database internals to the client; keep the detail in the server log.
            logger.exception("User deletion failed for user_id=%s", instance.pk)
            return Response({"detail": "La suppression a échoué. Consultez les journaux du serveur."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        return Response(status=status.HTTP_204_NO_CONTENT)

class UserRoleView(APIView):
    """Admin only: switch an account between student and manager (managers
    review payment orders). Admin and teacher accounts are not changed here."""
    permission_classes = (IsAdmin,)
    ALLOWED = ('student', 'manager')

    def patch(self, request, pk):
        role = request.data.get('role')
        if role not in self.ALLOWED:
            return Response({"detail": "Rôle invalide."}, status=status.HTTP_400_BAD_REQUEST)
        user = CustomUser.objects.filter(pk=pk).first()
        if user is None:
            return Response({"detail": "Utilisateur introuvable."}, status=status.HTTP_404_NOT_FOUND)
        if user.role not in self.ALLOWED:
            return Response({"detail": "Ce compte ne peut pas changer de rôle ici."}, status=status.HTTP_400_BAD_REQUEST)
        previous = user.role
        user.role = role
        user.is_approved = True
        user.save(update_fields=['role', 'is_approved'])
        from courses.audit import audit
        audit(request, 'user.role_change', user, previous=previous, role=role)
        return Response({"id": user.id, "role": user.role})


class AdminUserDetailView(APIView):
    """Admin-only detail view for a single user: profile + purchases + course progress."""
    permission_classes = (IsAdmin,)

    def get(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        enrollments_data = []
        for enrollment in Enrollment.objects.filter(student=user).select_related('course'):
            course = enrollment.course
            total_videos = course.videos.count()
            completed_videos = VideoProgress.objects.filter(
                student=user, video__course=course, is_completed=True
            ).count()
            progress_percent = round((completed_videos / total_videos) * 100) if total_videos else 0
            enrollments_data.append({
                'course_id': course.id,
                'course_title': course.title,
                'is_approved': enrollment.is_approved,
                'enrolled_at': enrollment.enrolled_at,
                'total_videos': total_videos,
                'completed_videos': completed_videos,
                'progress_percent': progress_percent,
            })

        book_purchases_data = [
            {
                'book_id': bp.book.id,
                'book_title': bp.book.title,
                'purchased_at': bp.purchased_at,
            }
            for bp in BookPurchase.objects.filter(user=user).select_related('book')
        ]

        payments_data = [
            {
                'id': p.id,
                'item_type': p.item_type,
                'item_id': p.item_id,
                'amount': str(p.amount),
                'status': p.status,
                'created_at': p.created_at,
            }
            for p in Payment.objects.filter(user=user)
        ]

        return Response({
            'user': UserSerializer(user).data,
            'enrollments': enrollments_data,
            'book_purchases': book_purchases_data,
            'payments': payments_data,
        })


class StatsView(APIView):
    permission_classes = (IsAdmin,)

    def get(self, request):
        return Response({
            "total_users": CustomUser.objects.exclude(role='admin').count(),
            "pending_users": CustomUser.objects.filter(is_approved=False, role='teacher').count(),
            "total_courses": Training.objects.count(),
            "brand_requests": BrandRequest.objects.count()
        })


class TeacherProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.role != 'teacher':
            return Response({'detail': 'Not a teacher.'}, status=status.HTTP_403_FORBIDDEN)
        profile, _ = TeacherProfile.objects.get_or_create(user=request.user)
        serializer = TeacherProfileSerializer(profile, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        if request.user.role != 'teacher':
            return Response({'detail': 'Not a teacher.'}, status=status.HTTP_403_FORBIDDEN)
        profile, _ = TeacherProfile.objects.get_or_create(user=request.user)
        # first_name/last_name are validated by the serializer before being applied below.
        serializer = TeacherProfileSerializer(
            profile, data=request.data,
            partial=True, context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            # Also update first_name / last_name on the user if provided
            user = request.user
            changed = False
            for field in ('first_name', 'last_name'):
                if field in serializer.validated_data:
                    setattr(user, field, serializer.validated_data[field])
                    changed = True
            if changed:
                user.save(update_fields=['first_name', 'last_name'])
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PublicTeacherProfileView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request, pk):
        try:
            teacher = CustomUser.objects.get(pk=pk, role='teacher', is_approved=True, is_active=True)
        except CustomUser.DoesNotExist:
            return Response({'detail': 'Teacher not found.'}, status=status.HTTP_404_NOT_FOUND)
        
        profile, _ = TeacherProfile.objects.get_or_create(user=teacher)
        profile_data = TeacherProfileSerializer(profile, context={'request': request}).data
        # Only this teacher's published courses (previously: every course on the platform,
        # including pending/rejected drafts of other teachers).
        courses = Training.objects.filter(teacher=teacher, status=Training.STATUS_APPROVED)
        courses_data = TrainingSerializer(courses, many=True, context={'request': request}).data
        return Response({
            'profile': profile_data,
            'courses': courses_data,
        })


class TeachersListView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request):
        teachers = CustomUser.objects.filter(role='teacher', is_approved=True)
        result = []
        for t in teachers:
            profile, _ = TeacherProfile.objects.get_or_create(user=t)
            result.append(TeacherProfileSerializer(profile, context={'request': request}).data)
        return Response(result)
