from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models
from django.http import Http404, HttpResponse
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from .audit import audit
from .certificate import format_hours, generate_certificate_pdf
from .media_access import can_access_book, can_access_course_content, can_access_video, resolve_media_user, serve_protected_file
from .models import (
    Book, BookPurchase, Category, Complaint, Conversation, CourseAttachment, CourseComment, Enrollment,
    Message, Module, Training, VideoLesson, VideoProgress,
)
from .permissions import (
    IsAdmin, IsAdminOrApprovedTeacher, IsAdminOrReadOnly, IsAuthorOrAdmin,
    IsCourseChildOwnerOrAdmin, IsCourseOwnerOrAdmin, IsVideoCourseOwnerOrAdmin, is_admin, is_approved_teacher, owns_course,
)
from .throttles import WriteTextThrottle
from rest_framework.settings import api_settings
from .serializers import (
    BookSerializer, CategorySerializer, ComplaintSerializer, ConversationSerializer,
    CourseAttachmentSerializer, CourseCommentSerializer, EnrollmentSerializer, MessageSerializer,
    ModuleSerializer, TrainingSerializer,
    VideoLessonSerializer, VideoProgressSerializer,
)

User = get_user_model()

# Backwards-compatible aliases (other modules import these names from here).
IsAdminUser = IsAdmin
IsTeacherOrAdmin = IsAdminOrApprovedTeacher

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

    if not video.is_free_preview:
        user = resolve_media_user(request, 'video', video.id)
        if user is None:
            return Response({"error": "Lien expiré ou invalide. Rechargez la page."}, status=401)
        if not can_access_video(user, video):
            return Response({"error": "Accès refusé. Vous devez être inscrit à cette formation."}, status=403)

    return serve_protected_file(request, video.video_file, disposition='inline')


# ─── Modules and course attachments ────────────────────────────────────────────

class _CourseChildViewSet(viewsets.ModelViewSet):
    """Shared rules for objects that belong to one course (modules, attachments):
    anyone may list a course's items; only its owner or an admin may change them."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS or getattr(self, 'action', None) == 'download':
            return [permissions.AllowAny()]
        return [IsAdminOrApprovedTeacher(), IsCourseChildOwnerOrAdmin()]

    def get_queryset(self):
        qs = self.model.objects.select_related('course')
        user = self.request.user
        if not is_admin(user):
            visible = models.Q(course__status=Training.STATUS_APPROVED)
            if user.is_authenticated:
                visible |= models.Q(course__teacher=user) | models.Q(course__submitted_by=user)
            qs = qs.filter(visible)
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
        if not can_access_course_content(user, attachment.course):
            return Response({"error": "Accès refusé. Vous devez être inscrite à cette formation."}, status=status.HTTP_403_FORBIDDEN)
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
        return [IsAdminOrApprovedTeacher(), IsVideoCourseOwnerOrAdmin()]

    def perform_create(self, serializer):
        # The academy's own uploads go live at once; only teacher uploads wait for review.
        if is_admin(self.request.user):
            serializer.save(status='approved')
        else:
            serializer.save()

    def perform_destroy(self, instance):
        audit(self.request, 'video.delete', instance, title=instance.title, course_id=instance.course_id)
        instance.delete()

    def get_queryset(self):
        user = self.request.user
        queryset = VideoLesson.objects.select_related('course')
        if is_admin(user):
            pass
        elif is_approved_teacher(user):
            queryset = queryset.filter(
                models.Q(course__teacher=user) | models.Q(course__submitted_by=user)
                | models.Q(status='approved', course__status=Training.STATUS_APPROVED)
                | models.Q(is_free_preview=True, course__status=Training.STATUS_APPROVED)
            )
        else:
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

    @action(detail=False, methods=['post'])
    def reorder(self, request):
        updates = request.data.get('updates', [])
        if not isinstance(updates, list) or len(updates) > 500:
            return Response({"error": "Format invalide."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            pairs = [(int(i['id']), int(i['order'])) for i in updates if isinstance(i, dict)]
        except (KeyError, TypeError, ValueError):
            return Response({"error": "Format invalide."}, status=status.HTTP_400_BAD_REQUEST)
        videos = {v.id: v for v in VideoLesson.objects.select_related('course').filter(id__in=[p[0] for p in pairs])}
        if not is_admin(request.user):
            if any(not owns_course(request.user, v.course) for v in videos.values()):
                return Response({'detail': "Vous ne pouvez réordonner que vos propres vidéos."}, status=status.HTTP_403_FORBIDDEN)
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
        if self.action == 'my_courses':
            return [IsAdminOrApprovedTeacher()]
        return [IsAdminOrApprovedTeacher(), IsCourseOwnerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        if is_admin(user):
            queryset = Training.objects.all()
        elif is_approved_teacher(user):
            # Own courses (any status) + everything approved.
            queryset = Training.objects.filter(
                models.Q(status=Training.STATUS_APPROVED) | models.Q(submitted_by=user) | models.Q(teacher=user)
            ).distinct()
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
        if is_admin(user):
            serializer.save(status=serializer.validated_data.get('status', Training.STATUS_APPROVED))
        else:
            serializer.save(
                submitted_by=user, teacher=user,
                status=Training.STATUS_PENDING, submitted_at=timezone.now(),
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

    @action(detail=False, methods=['get'])
    def my_courses(self, request):
        """Courses the teacher submitted themselves, plus courses an admin assigned them to."""
        courses = Training.objects.filter(
            models.Q(submitted_by=request.user) | models.Q(teacher=request.user)
        ).distinct()
        return Response(TrainingSerializer(courses, many=True, context={'request': request}).data)


# ─── Enrollments ───────────────────────────────────────────────────────────────

class EnrollmentViewSet(viewsets.ModelViewSet):
    """Enrollments are granted by payment (payment_views._grant_access) or by
    an admin (`grant`). Listing/editing them is admin-only."""
    queryset = Enrollment.objects.select_related('student', 'course')
    serializer_class = EnrollmentSerializer
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_permissions(self):
        if self.action in ('mine', 'my_students'):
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

    @action(detail=False, methods=['get'])
    def my_students(self, request):
        """Students with approved access to courses taught by the requesting teacher."""
        if not is_approved_teacher(request.user):
            return Response({'detail': 'Teacher only.'}, status=status.HTTP_403_FORBIDDEN)
        enrollments = Enrollment.objects.filter(
            course__teacher=request.user, is_approved=True
        ).select_related('student', 'course')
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

        enrollment, created = Enrollment.objects.update_or_create(
            student=student, course=course, defaults={'is_approved': True},
        )
        if course.teacher_id and course.teacher_id != student.id:
            Conversation.objects.get_or_create(student=student, teacher_id=course.teacher_id)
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
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrAdmin]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = CourseComment.objects.filter(parent__isnull=True)
        if self.action not in ('list',):
            queryset = CourseComment.objects.all()
        if not is_admin(self.request.user):
            queryset = queryset.filter(course__status=Training.STATUS_APPROVED)
        course_id = self.request.query_params.get('course_id')
        if course_id:
            try:
                queryset = queryset.filter(course_id=int(course_id))
            except (TypeError, ValueError):
                return queryset.none()
        return queryset.select_related('user', 'course').prefetch_related('replies__user')

    def perform_create(self, serializer):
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


# ─── Conversations ─────────────────────────────────────────────────────────────

class ConversationViewSet(viewsets.ModelViewSet):
    """Messenger-style conversations between students and teachers.
    Participants are fixed at creation; there is no update or delete."""
    serializer_class = ConversationSerializer
    throttle_classes = [*api_settings.DEFAULT_THROTTLE_CLASSES, WriteTextThrottle]
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        qs = Conversation.objects.select_related('student', 'teacher')
        if is_admin(user):
            return qs
        return qs.filter(models.Q(student=user) | models.Q(teacher=user))

    def create(self, request, *args, **kwargs):
        user = request.user

        if user.role == 'teacher':
            if not is_approved_teacher(user):
                return Response({'error': 'Compte formateur non approuvé.'}, status=status.HTTP_403_FORBIDDEN)
            try:
                student = User.objects.get(id=int(request.data.get('student_id')), role='student')
            except (TypeError, ValueError):
                return Response({'error': 'student_id required'}, status=status.HTTP_400_BAD_REQUEST)
            except User.DoesNotExist:
                return Response({'error': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

            if not Enrollment.objects.filter(student=student, course__teacher=user, is_approved=True).exists():
                return Response(
                    {'error': "Cet étudiant n'est inscrit à aucune de vos formations."},
                    status=status.HTTP_403_FORBIDDEN
                )
            conv, created = Conversation.objects.get_or_create(student=student, teacher=user)
        elif user.role == 'student':
            try:
                teacher = User.objects.get(id=int(request.data.get('teacher_id')), role='teacher', is_approved=True)
            except (TypeError, ValueError):
                return Response({'error': 'teacher_id required'}, status=status.HTTP_400_BAD_REQUEST)
            except User.DoesNotExist:
                return Response({'error': 'Teacher not found'}, status=status.HTTP_404_NOT_FOUND)
            conv, created = Conversation.objects.get_or_create(student=user, teacher=teacher)
        else:
            return Response({'error': 'Non autorisé.'}, status=status.HTTP_403_FORBIDDEN)

        return Response(ConversationSerializer(conv, context={'request': request}).data,
                        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def messages(self, request, pk=None):
        """Get all messages in a conversation and mark received ones as read."""
        conv = self.get_object()
        if request.user.id in (conv.student_id, conv.teacher_id):
            conv.messages.exclude(sender=request.user).filter(is_read=False).update(is_read=True)
        msgs = conv.messages.select_related('sender')
        return Response(MessageSerializer(msgs, many=True, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        """Send a message in the conversation (participants only)."""
        conv = self.get_object()
        if request.user.id not in (conv.student_id, conv.teacher_id):
            return Response({'error': 'Seuls les participants peuvent écrire.'}, status=status.HTTP_403_FORBIDDEN)

        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'error': 'Message cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(body) > MAX_TEXT_LENGTH:
            return Response({'error': 'Message trop long.'}, status=status.HTTP_400_BAD_REQUEST)
        msg = Message.objects.create(conversation=conv, sender=request.user, body=body)
        conv.save(update_fields=['updated_at'])
        return Response(MessageSerializer(msg, context={'request': request}).data, status=status.HTTP_201_CREATED)


# ─── Complaints ────────────────────────────────────────────────────────────────

class ComplaintViewSet(viewsets.ModelViewSet):
    """Students can complain to admins about unresponsive teachers."""
    serializer_class = ComplaintSerializer
    throttle_classes = [*api_settings.DEFAULT_THROTTLE_CLASSES, WriteTextThrottle]
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        qs = Complaint.objects.select_related('student', 'teacher')
        if is_admin(user):
            return qs
        return qs.filter(student=user)

    def create(self, request, *args, **kwargs):
        reason = str(request.data.get('reason', '')).strip()
        if not reason:
            return Response({'error': 'teacher_id and reason are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(reason) > MAX_TEXT_LENGTH:
            return Response({'error': 'Texte trop long.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            teacher = User.objects.get(id=int(request.data.get('teacher_id')), role='teacher')
        except (TypeError, ValueError):
            return Response({'error': 'teacher_id and reason are required.'}, status=status.HTTP_400_BAD_REQUEST)
        except User.DoesNotExist:
            return Response({'error': 'Teacher not found'}, status=status.HTTP_404_NOT_FOUND)

        complaint = Complaint.objects.create(student=request.user, teacher=teacher, reason=reason)
        return Response(ComplaintSerializer(complaint).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin])
    def resolve(self, request, pk=None):
        """Admin marks complaint as resolved."""
        complaint = self.get_object()
        complaint.is_resolved = True
        complaint.save(update_fields=['is_resolved'])
        return Response(ComplaintSerializer(complaint).data)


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
    if course.teacher:
        teacher_name = (course.teacher.full_name.strip() or course.teacher.username)[:120]
    else:
        teacher_name = settings.BRAND_NAME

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


# ─── Books ─────────────────────────────────────────────────────────────────────

class BookViewSet(viewsets.ModelViewSet):
    serializer_class = BookSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = Book.objects.all()
        category_id = self.request.query_params.get('category_id')
        if category_id is not None:
            ids = _descendant_category_ids(category_id)
            queryset = queryset.filter(category_id__in=ids) if ids else queryset.none()
        return queryset

    @action(detail=True, methods=['get'], permission_classes=[permissions.AllowAny])
    def download(self, request, pk=None):
        book = self.get_object()
        user = resolve_media_user(request, 'book', book.id)
        if user is None:
            return Response({"error": "Non autorisé. Veuillez vous connecter."}, status=status.HTTP_401_UNAUTHORIZED)
        if not can_access_book(user, book):
            return Response({"error": "Accès refusé. Vous devez acheter ce livre pour le télécharger."}, status=status.HTTP_403_FORBIDDEN)
        if not book.book_file:
            raise Http404("Aucun fichier PDF associé à ce livre.")
        return serve_protected_file(request, book.book_file, disposition='inline', content_type='application/pdf')


# ─── Public stats (homepage) ───────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def public_stats(request):
    """Real platform figures for the homepage (replaces hard-coded marketing numbers).
    Aggregates only, no personal data; cached for 10 minutes."""
    from django.core.cache import cache
    data = cache.get('public_stats_v1')
    if data is None:
        data = {
            'students': User.objects.filter(role='student', is_active=True).count(),
            'courses': Training.objects.filter(status=Training.STATUS_APPROVED).count(),
            'teachers': User.objects.filter(role='teacher', is_approved=True, is_active=True).count(),
            'books': Book.objects.count(),
        }
        cache.set('public_stats_v1', data, 600)
    return Response(data)
