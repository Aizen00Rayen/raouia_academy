from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models
from django.http import Http404, HttpResponse
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .audit import audit
from .certificate import format_hours, generate_certificate_pdf
from .media_access import (
    can_access_book, can_access_course_content, can_access_video, is_public_preview, resolve_media_user, serve_protected_file,
)
from .models import (
    Category, CourseAttachment, CourseComment, Enrollment,
    Module, Training, VideoLesson, VideoProgress,
)
from .permissions import IsAdmin, IsAdminOrReadOnly, IsAuthorOrAdmin, is_admin
from .throttles import WriteTextThrottle
from rest_framework.settings import api_settings
from .serializers import (
    CategorySerializer, CourseAttachmentSerializer, CourseCommentSerializer, EnrollmentSerializer,
    ModuleSerializer, TrainingSerializer, VideoLessonSerializer, VideoProgressSerializer,
)

User = get_user_model()

MAX_TEXT_LENGTH = 5000


def _descendant_category_ids(category_id):
    """Category id plus all of its sub-category ids, or None if it doesn't exist."""
    try:
        category = Category.objects.get(id=int(category_id))
    except (Category.DoesNotExist, TypeError, ValueError):
        return None

    def walk(cat, depth=0):
        ids = [cat.id]
        if depth < 10:  # guard against cycles in the parent chain
            for child in cat.subcategories.all():
                ids.extend(walk(child, depth + 1))
        return ids

    return walk(category)


# ─── Protected media ───────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def stream_video(request, pk):
    try:
        video = VideoLesson.objects.select_related('course').get(pk=pk)
    except VideoLesson.DoesNotExist:
        raise Http404

    if not is_public_preview(video):
        user = resolve_media_user(request, 'video', video.id)
        if user is None:
            return Response({"error": "Lien expiré ou invalide. Rechargez la page."}, status=401)
        if not can_access_video(user, video):
            return Response({"error": "Accès refusé. Vous devez être inscrit à cette formation."}, status=403)

    return serve_protected_file(request, video.video_file, disposition='inline')


# ─── Modules and course attachments ────────────────────────────────────────────

class _CourseChildViewSet(viewsets.ModelViewSet):
    """Shared rules for objects that belong to one course (modules, attachments):
    anyone may list a published course's items; only admins change them."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS or getattr(self, 'action', None) == 'download':
            return [permissions.AllowAny()]
        return [IsAdmin()]

    def get_queryset(self):
        qs = self.model.objects.select_related('course')
        user = self.request.user
        if not is_admin(user):
            qs = qs.filter(course__status=Training.STATUS_APPROVED)
        course_id = self.request.query_params.get('course')
        if course_id:
            if not str(course_id).isdigit():
                return qs.none()
            qs = qs.filter(course_id=int(course_id))
        return qs

    def perform_destroy(self, instance):
        audit(self.request, f'{self.audit_name}.delete', instance, title=instance.title, course_id=instance.course_id)
        instance.delete()


class ModuleViewSet(_CourseChildViewSet):
    model = Module
    serializer_class = ModuleSerializer
    audit_name = 'module'


class CourseAttachmentViewSet(_CourseChildViewSet):
    model = CourseAttachment
    serializer_class = CourseAttachmentSerializer
    audit_name = 'attachment'

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        attachment = self.get_object()
        user = resolve_media_user(request, 'attachment', attachment.id)
        if user is None:
            return Response({"error": "Lien expiré ou invalide. Rechargez la page."}, status=status.HTTP_401_UNAUTHORIZED)
        if not can_access_book(user, attachment.course):
            return Response({"error": "Accès refusé : le livre PDF fait partie des offres « formation + livre »."}, status=status.HTTP_403_FORBIDDEN)
        return serve_protected_file(request, attachment.file, disposition='inline', content_type='application/pdf',
                                    filename=f"{attachment.title[:80]}.pdf")


# ─── Categories ────────────────────────────────────────────────────────────────

class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        # List: root categories only (sub-categories are nested). Detail: all.
        if self.action == 'list':
            return Category.objects.filter(parent__isnull=True)
        return Category.objects.all()


# ─── Video lessons ─────────────────────────────────────────────────────────────

class VideoLessonViewSet(viewsets.ModelViewSet):
    queryset = VideoLesson.objects.all()  # router basename only; see get_queryset
    serializer_class = VideoLessonSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [IsAdmin()]

    def perform_create(self, serializer):
        serializer.save(status='approved')  # only admins upload: lessons go live at once

    def perform_destroy(self, instance):
        audit(self.request, 'video.delete', instance, title=instance.title, course_id=instance.course_id)
        instance.delete()

    def get_queryset(self):
        user = self.request.user
        queryset = VideoLesson.objects.select_related('course')
        if not is_admin(user):
            queryset = queryset.filter(course__status=Training.STATUS_APPROVED).filter(
                models.Q(status='approved') | models.Q(is_free_preview=True)
            )
        course_id = self.request.query_params.get('course_id')
        if course_id is not None:
            try:
                queryset = queryset.filter(course_id=int(course_id))
            except (TypeError, ValueError):
                return queryset.none()
        return queryset.distinct()

    @action(detail=False, methods=['post'], permission_classes=[IsAdmin])
    def reorder(self, request):
        updates = request.data.get('updates', [])
        if not isinstance(updates, list) or len(updates) > 500:
            return Response({"error": "Format invalide."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            pairs = [(int(i['id']), int(i['order'])) for i in updates if isinstance(i, dict)]
        except (KeyError, TypeError, ValueError):
            return Response({"error": "Format invalide."}, status=status.HTTP_400_BAD_REQUEST)
        videos = set(VideoLesson.objects.filter(id__in=[p[0] for p in pairs]).values_list('id', flat=True))
        for video_id, new_order in pairs:
            if video_id in videos and 0 <= new_order <= 100000:
                VideoLesson.objects.filter(id=video_id).update(order=new_order)
        return Response({"status": "success"}, status=status.HTTP_200_OK)

    def _admin_set(self, request, **fields):
        if not is_admin(request.user):
            return Response({'detail': 'Admin only.'}, status=status.HTTP_403_FORBIDDEN)
        video = self.get_object()
        for k, v in fields.items():
            setattr(video, k, v)
        video.save(update_fields=list(fields))
        audit(request, 'video.update_admin_fields', video, **fields)
        return Response(VideoLessonSerializer(video, context={'request': request}).data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def approve(self, request, pk=None):
        return self._admin_set(request, status='approved')

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def reject(self, request, pk=None):
        return self._admin_set(request, status='rejected')

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def set_preview(self, request, pk=None):
        video = self.get_object()
        # Only one free preview per course.
        VideoLesson.objects.filter(course=video.course, is_free_preview=True).exclude(pk=video.pk).update(is_free_preview=False)
        return self._admin_set(request, is_free_preview=True)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def unset_preview(self, request, pk=None):
        return self._admin_set(request, is_free_preview=False)


# ─── Courses ───────────────────────────────────────────────────────────────────

class TrainingViewSet(viewsets.ModelViewSet):
    serializer_class = TrainingSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        return [IsAdmin()]

    def get_queryset(self):
        user = self.request.user
        if is_admin(user):
            queryset = Training.objects.all()
        else:
            queryset = Training.objects.filter(status=Training.STATUS_APPROVED)

        category_id = self.request.query_params.get('category_id')
        if category_id is not None:
            ids = _descendant_category_ids(category_id)
            queryset = queryset.filter(category_id__in=ids) if ids else queryset.none()

        status_filter = self.request.query_params.get('status')
        if status_filter:
            if status_filter not in dict(Training.STATUS_CHOICES):
                return queryset.none()
            queryset = queryset.filter(status=status_filter)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(
            status=serializer.validated_data.get('status', Training.STATUS_APPROVED),
            teacher=serializer.validated_data.get('teacher') or user, submitted_by=user,
        )

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def approve(self, request, pk=None):
        course = self.get_object()
        course.status = Training.STATUS_APPROVED
        course.rejection_reason = ''
        course.reviewed_at = timezone.now()
        course.save(update_fields=['status', 'rejection_reason', 'reviewed_at'])
        audit(request, 'course.approve', course)
        return Response(TrainingSerializer(course, context={'request': request}).data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def reject(self, request, pk=None):
        course = self.get_object()
        course.status = Training.STATUS_REJECTED
        course.rejection_reason = str(request.data.get('reason', ''))[:MAX_TEXT_LENGTH]
        course.reviewed_at = timezone.now()
        course.save(update_fields=['status', 'rejection_reason', 'reviewed_at'])
        audit(request, 'course.reject', course)
        return Response(TrainingSerializer(course, context={'request': request}).data)

    def perform_destroy(self, instance):
        audit(self.request, 'course.delete', instance, title=instance.title)
        instance.delete()

    def perform_update(self, serializer):
        before = {f: getattr(serializer.instance, f) for f in ('price_dzd', 'discount_percent', 'admin_discount_percent', 'status', 'teacher_id')}
        course = serializer.save()
        changed = {f: f"{before[f]} -> {getattr(course, f)}" for f in before if getattr(course, f) != before[f]}
        if changed:
            audit(self.request, 'course.update', course, **changed)


# ─── Enrollments ───────────────────────────────────────────────────────────────

class EnrollmentViewSet(viewsets.ModelViewSet):
    """Enrollments are granted by payment (payment_views._grant_access) or by
    an admin (`grant`). Listing/editing them is admin-only."""
    queryset = Enrollment.objects.select_related('student', 'course')
    serializer_class = EnrollmentSerializer
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_permissions(self):
        if self.action == 'mine':
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def perform_update(self, serializer):
        enrollment = serializer.save()
        audit(self.request, 'enrollment.update', enrollment, student_id=enrollment.student_id,
              course_id=enrollment.course_id, is_approved=enrollment.is_approved)

    def perform_destroy(self, instance):
        audit(self.request, 'enrollment.delete', instance, student_id=instance.student_id, course_id=instance.course_id)
        instance.delete()

    @action(detail=False, methods=['get'])
    def mine(self, request):
        enrollments = Enrollment.objects.filter(student=request.user).select_related('course')
        return Response(self.get_serializer(enrollments, many=True).data)

    @action(detail=False, methods=['post'])
    def grant(self, request):
        """Admin grants a student free/approved access to a course, bypassing payment."""
        try:
            student = User.objects.get(pk=int(request.data.get('student_id')))
            course = Training.objects.get(pk=int(request.data.get('course_id')))
        except (TypeError, ValueError):
            return Response({'detail': 'student_id et course_id sont requis.'}, status=status.HTTP_400_BAD_REQUEST)
        except User.DoesNotExist:
            return Response({'detail': 'Utilisateur introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        except Training.DoesNotExist:
            return Response({'detail': 'Formation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        offer = str(request.data.get('offer') or 'book')
        if offer not in ('course', 'book', 'coaching'):
            return Response({'detail': 'Offre inconnue.'}, status=status.HTTP_400_BAD_REQUEST)
        from .offers import coaching_end
        defaults = {'is_approved': True, 'offer': offer}
        if offer == 'coaching':
            defaults['coaching_until'] = coaching_end(course)
        enrollment, created = Enrollment.objects.update_or_create(student=student, course=course, defaults=defaults)
        audit(request, 'enrollment.grant', enrollment, student_id=student.id, course_id=course.id)
        return Response(
            EnrollmentSerializer(enrollment, context={'request': request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


# ─── Video progress ────────────────────────────────────────────────────────────

class VideoProgressViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = VideoProgressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return VideoProgress.objects.filter(student=self.request.user)

    @action(detail=False, methods=['post'])
    def toggle(self, request):
        try:
            video = VideoLesson.objects.select_related('course').get(id=int(request.data.get('video_id')))
        except (TypeError, ValueError):
            return Response({"error": "video_id is required"}, status=status.HTTP_400_BAD_REQUEST)
        except VideoLesson.DoesNotExist:
            return Response({"error": "Video not found"}, status=status.HTTP_404_NOT_FOUND)

        # Progress (and thus certificates) only for enrolled users, owners and admins.
        if not can_access_video(request.user, video, allow_preview=False):
            return Response({"error": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        progress, _ = VideoProgress.objects.get_or_create(student=request.user, video=video)
        progress.is_completed = not progress.is_completed
        progress.save()
        return Response({"status": "success", "is_completed": progress.is_completed})


# ─── Comments ──────────────────────────────────────────────────────────────────

class CourseCommentViewSet(viewsets.ModelViewSet):
    queryset = CourseComment.objects.all()  # router basename only; see get_queryset
    serializer_class = CourseCommentSerializer
    throttle_classes = [*api_settings.DEFAULT_THROTTLE_CLASSES, WriteTextThrottle]
    # Course Q&A lives in the student space: only signed-in users read it, and
    # only people with access to the course (enrolled, owner, admin) see or post.
    permission_classes = [permissions.IsAuthenticated, IsAuthorOrAdmin]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        queryset = CourseComment.objects.filter(parent__isnull=True)
        if self.action not in ('list',):
            queryset = CourseComment.objects.all()
        if not is_admin(user):
            queryset = queryset.filter(course__status=Training.STATUS_APPROVED).filter(
                models.Q(course__enrollments__student=user, course__enrollments__is_approved=True)
                | models.Q(course__teacher=user) | models.Q(course__submitted_by=user)
            ).distinct()
        course_id = self.request.query_params.get('course_id')
        if course_id:
            try:
                queryset = queryset.filter(course_id=int(course_id))
            except (TypeError, ValueError):
                return queryset.none()
        return queryset.select_related('user', 'course').prefetch_related('replies__user')

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        if course.status != Training.STATUS_APPROVED and not is_admin(self.request.user):
            raise PermissionDenied("Formation introuvable.")
        if not can_access_course_content(self.request.user, course):
            raise PermissionDenied("Réservé aux inscrites de cette formation.")
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def mark_read(self, request, pk=None):
        comment = self.get_object()
        comment.is_read = True
        comment.save(update_fields=['is_read'])
        return Response(CourseCommentSerializer(comment, context={'request': request}).data)

    @action(detail=False, methods=['post'], permission_classes=[IsAdmin])
    def mark_all_read(self, request):
        CourseComment.objects.filter(is_read=False).update(is_read=True)
        return Response({'status': 'ok'})


# ─── Certificates ──────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def generate_certificate(request, course_id):
    user = request.user
    try:
        enrollment = Enrollment.objects.select_related('course__teacher').get(
            student=user, course_id=course_id, is_approved=True
        )
    except Enrollment.DoesNotExist:
        return Response({"error": "Non inscrit ou non approuvé."}, status=403)

    course = enrollment.course
    video_ids = list(course.videos.filter(status='approved').values_list('id', flat=True))
    if not video_ids:
        return Response({"error": "Aucune vidéo dans ce cours."}, status=400)

    completed = VideoProgress.objects.filter(student=user, video_id__in=video_ids, is_completed=True).count()
    if completed < len(video_ids):
        return Response({"error": "Formation non terminée."}, status=400)

    student_name = (user.certificate_name.strip() or user.full_name.strip() or user.username)[:120]
    course_title = (course.certificate_title.strip() or course.title)[:200]
    teacher_name = settings.INSTRUCTOR_NAME[:120]

    total_seconds = sum(course.videos.filter(id__in=video_ids).values_list('duration_seconds', flat=True))
    duration_label = format_hours(total_seconds) if total_seconds else course.duration.strip()[:40]

    buffer = generate_certificate_pdf(
        student_name=student_name,
        course_title=course_title,
        date_str=date.today().strftime("%d/%m/%Y"),
        teacher_name=teacher_name,
        duration_label=duration_label,
    )

    response = HttpResponse(buffer, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="certificat_{int(course_id)}.pdf"'
    response['Cache-Control'] = 'private, no-store'
    return response


# ─── Public stats (homepage) ───────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def public_stats(request):
    """Real platform figures for the homepage (replaces hard-coded marketing numbers).
    Aggregates only, no personal data; cached for 10 minutes."""
    from django.core.cache import cache
    data = cache.get('public_stats_v3')
    if data is None:
        data = {
            'students': User.objects.filter(role='student', is_active=True).count(),
            'courses': Training.objects.filter(status=Training.STATUS_APPROVED).count(),
        }
        cache.set('public_stats_v3', data, 600)
    return Response(data)
