from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Training, Category, Module, CourseAttachment, VideoLesson, Enrollment, VideoProgress, CourseComment, Book, BookPurchase, Coupon, Conversation, Message, Complaint
from .permissions import AdminOnlyFieldsMixin, is_admin, owns_course
from .media_access import can_access_video, can_access_book, can_access_course_content, signed_media_url
from .pricing import PAYPART_MIN_PRICE, compute_price
from .upload_validation import validate_image, validate_pdf, validate_video

User = get_user_model()

class CategorySerializer(serializers.ModelSerializer):
    subcategories = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'parent', 'subcategories']

    def get_subcategories(self, obj):
        if obj.subcategories.exists():
            return CategorySerializer(obj.subcategories.all(), many=True, context=self.context).data
        return []

class VideoLessonSerializer(AdminOnlyFieldsMixin, serializers.ModelSerializer):
    stream_url = serializers.SerializerMethodField()

    # Only admins may approve/reject a video or expose it as a free preview.
    admin_only_fields = ('status', 'is_free_preview')

    class Meta:
        model = VideoLesson
        fields = ['id', 'title', 'description', 'duration_seconds', 'order', 'course', 'module', 'stream_url', 'video_file', 'status', 'is_free_preview']
        extra_kwargs = {
            'video_file': {'write_only': True, 'required': False},
            'title': {'max_length': 255},
        }

    def validate_video_file(self, f):
        return validate_video(f)

    def validate_course(self, course):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not (is_admin(user) or owns_course(user, course)):
            raise serializers.ValidationError("Vous ne pouvez ajouter des vidéos qu'à vos propres formations.")
        return course

    def validate(self, attrs):
        module = attrs.get('module')
        course = attrs.get('course') or getattr(self.instance, 'course', None)
        if module is not None and course is not None and module.course_id != course.id:
            raise serializers.ValidationError({'module': "Ce module appartient à une autre formation."})
        return attrs

    def get_stream_url(self, obj):
        """Free previews get a plain URL. Users with access get a short-lived
        URL signed for them and this video only. Others get the plain URL,
        which the stream endpoint will refuse."""
        request = self.context.get('request')
        path = f"/api/video-lessons/{obj.id}/stream/"
        user = getattr(request, 'user', None)
        if not obj.is_free_preview and user and user.is_authenticated:
            cache = self.context.setdefault('_video_access_cache', {})
            key = (user.id, obj.id)
            if key not in cache:
                cache[key] = can_access_video(user, obj)
            if cache[key]:
                return signed_media_url(request, path, user, 'video', obj.id)
        return path

def _validate_owned_course(serializer, course):
    request = serializer.context.get('request')
    user = getattr(request, 'user', None)
    if not (is_admin(user) or owns_course(user, course)):
        raise serializers.ValidationError("Vous ne pouvez modifier que vos propres formations.")
    return course


class ModuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Module
        fields = ['id', 'course', 'title', 'order']
        extra_kwargs = {'title': {'max_length': 255}}

    def validate_course(self, course):
        if self.instance is not None and course.id != self.instance.course_id:
            raise serializers.ValidationError("Un module ne peut pas changer de formation.")
        return _validate_owned_course(self, course)


class CourseAttachmentSerializer(serializers.ModelSerializer):
    """Title is public (it appears on the course page); the download link is
    only given to users who can open the course content."""
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = CourseAttachment
        fields = ['id', 'course', 'title', 'order', 'file', 'download_url', 'created_at']
        read_only_fields = ['created_at']
        extra_kwargs = {'file': {'write_only': True}, 'title': {'max_length': 255}}

    def validate_file(self, f):
        return validate_pdf(f)

    def validate_course(self, course):
        if self.instance is not None and course.id != self.instance.course_id:
            raise serializers.ValidationError("Un support ne peut pas changer de formation.")
        return _validate_owned_course(self, course)

    def get_download_url(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not (user and user.is_authenticated):
            return None
        cache = self.context.setdefault('_course_access_cache', {})
        if obj.course_id not in cache:
            cache[obj.course_id] = can_access_course_content(user, obj.course)
        if not cache[obj.course_id]:
            return None
        return signed_media_url(request, f"/api/course-attachments/{obj.id}/download/", user, 'attachment', obj.id)


class TrainingSerializer(AdminOnlyFieldsMixin, serializers.ModelSerializer):
    # Review workflow and ownership fields are controlled by admins only.
    admin_only_fields = (
        'status', 'teacher', 'submitted_by', 'admin_discount_percent',
        'rejection_reason', 'submitted_at', 'reviewed_at',
    )

    category_details = CategorySerializer(source='category', read_only=True)
    videos = serializers.SerializerMethodField()
    modules = ModuleSerializer(many=True, read_only=True)
    attachments = CourseAttachmentSerializer(many=True, read_only=True)
    teacher_details = serializers.SerializerMethodField()
    submitted_by_details = serializers.SerializerMethodField()
    discounted_price = serializers.SerializerMethodField()

    class Meta:
        model = Training
        fields = '__all__'

    def get_videos(self, obj):
        request = self.context.get('request')
        user = request.user if request else None
        qs = obj.videos.all()
        if not (is_admin(user) or owns_course(user, obj)):
            # Everyone else sees approved videos (metadata only; streaming is
            # authorised separately) plus the free preview.
            from django.db.models import Q
            qs = qs.filter(Q(status='approved') | Q(is_free_preview=True))
        return VideoLessonSerializer(qs, many=True, context=self.context).data

    def validate_price_dzd(self, value):
        if value < PAYPART_MIN_PRICE:
            raise serializers.ValidationError(
                f"Le prix minimum est de {PAYPART_MIN_PRICE} DZD (limite du paiement en ligne Paypart).")
        return value

    def validate_cover_image(self, f):
        return validate_image(f)

    def validate_discount_percent(self, value):
        if value > 100:
            raise serializers.ValidationError("La réduction doit être comprise entre 0 et 100.")
        return value

    validate_admin_discount_percent = validate_discount_percent


    def get_teacher_details(self, obj):
        if obj.teacher:
            return {
                'id': obj.teacher.id,
                'name': f"{obj.teacher.first_name} {obj.teacher.last_name}".strip() or obj.teacher.username,
                'username': obj.teacher.username,
            }
        return None

    def get_submitted_by_details(self, obj):
        if obj.submitted_by:
            return {
                'id': obj.submitted_by.id,
                'name': f"{obj.submitted_by.first_name} {obj.submitted_by.last_name}".strip() or obj.submitted_by.username,
                'username': obj.submitted_by.username,
            }
        return None

    def get_discounted_price(self, obj):
        """Exactly what the buyer will be charged (see courses.pricing)."""
        return float(compute_price(obj))

class UserSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email']

class EnrollmentSerializer(AdminOnlyFieldsMixin, serializers.ModelSerializer):
    student_details = UserSimpleSerializer(source='student', read_only=True)
    course_details = TrainingSerializer(source='course', read_only=True)

    # Only an admin can approve an enrollment (students get access by paying).
    admin_only_fields = ('is_approved',)

    class Meta:
        model = Enrollment
        fields = '__all__'
        read_only_fields = ['student', 'enrolled_at']

    def update(self, instance, validated_data):
        validated_data.pop('course', None)  # an enrollment can't be moved to another course
        return super().update(instance, validated_data)

class VideoProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoProgress
        fields = ['id', 'student', 'video', 'is_completed', 'completed_at']
        read_only_fields = ['student', 'video', 'is_completed', 'completed_at']

class CourseCommentReplySerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.username', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = CourseComment
        fields = ['id', 'user', 'user_name', 'user_role', 'course', 'content', 'created_at', 'parent', 'is_read']
        read_only_fields = ['user', 'created_at']

class CourseCommentSerializer(AdminOnlyFieldsMixin, serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.username', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    replies = CourseCommentReplySerializer(many=True, read_only=True)
    content = serializers.CharField(max_length=5000, trim_whitespace=True)

    admin_only_fields = ('is_read',)

    class Meta:
        model = CourseComment
        fields = ['id', 'user', 'user_name', 'user_role', 'course', 'course_title', 'content', 'created_at', 'parent', 'is_read', 'replies']
        read_only_fields = ['user', 'created_at']

    def validate(self, attrs):
        if self.instance is not None:
            # Edits may only change the text; a comment can't be moved.
            attrs.pop('course', None)
            attrs.pop('parent', None)
            return attrs
        parent, course = attrs.get('parent'), attrs.get('course')
        if parent is not None and course is not None and parent.course_id != course.id:
            raise serializers.ValidationError("La réponse doit appartenir à la même formation.")
        return attrs


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()
    sender_username = serializers.CharField(source='sender.username', read_only=True)

    class Meta:
        model = Message
        fields = ['id', 'conversation', 'sender', 'sender_name', 'sender_username', 'body', 'sent_at', 'is_read']
        read_only_fields = ['sender', 'sent_at', 'conversation']

    def get_sender_name(self, obj):
        return f"{obj.sender.first_name} {obj.sender.last_name}".strip() or obj.sender.username


class ConversationSerializer(serializers.ModelSerializer):
    student_details = serializers.SerializerMethodField()
    teacher_details = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ['id', 'student', 'teacher', 'student_details', 'teacher_details',
                  'last_message', 'unread_count', 'access_expires_at', 'created_at', 'updated_at']
        # Participants are fixed at creation (see ConversationViewSet.create).
        read_only_fields = ['student', 'teacher', 'access_expires_at', 'created_at', 'updated_at']

    def get_student_details(self, obj):
        u = obj.student
        return {
            'id': u.id, 'username': u.username,
            'name': f"{u.first_name} {u.last_name}".strip() or u.username,
        }

    def get_teacher_details(self, obj):
        u = obj.teacher
        return {
            'id': u.id, 'username': u.username,
            'name': f"{u.first_name} {u.last_name}".strip() or u.username,
        }

    def get_last_message(self, obj):
        msg = obj.messages.order_by('-sent_at').first()
        if msg:
            return {'body': msg.body, 'sent_at': msg.sent_at, 'sender_id': msg.sender_id}
        return None

    def get_unread_count(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.messages.filter(is_read=False).exclude(sender=request.user).count()
        return 0


class ComplaintSerializer(serializers.ModelSerializer):
    student_details = serializers.SerializerMethodField()
    teacher_details = serializers.SerializerMethodField()

    class Meta:
        model = Complaint
        fields = ['id', 'student', 'teacher', 'student_details', 'teacher_details', 'reason', 'created_at', 'is_resolved']
        read_only_fields = ['student', 'teacher', 'created_at', 'is_resolved']

    def get_student_details(self, obj):
        u = obj.student
        return {'id': u.id, 'username': u.username, 'name': f"{u.first_name} {u.last_name}".strip() or u.username}

    def get_teacher_details(self, obj):
        u = obj.teacher
        return {'id': u.id, 'username': u.username, 'name': f"{u.first_name} {u.last_name}".strip() or u.username}


class BookSerializer(AdminOnlyFieldsMixin, serializers.ModelSerializer):
    admin_only_fields = ('admin_discount_percent',)

    category_details = CategorySerializer(source='category', read_only=True)
    discounted_price = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = ['id', 'title', 'category', 'category_details', 'description', 'author',
                  'price_dzd', 'discount_percent', 'admin_discount_percent', 'discounted_price', 'cover_image', 'book_file', 'created_at']
        read_only_fields = ['created_at']
        extra_kwargs = {
            'book_file': {'required': False}
        }

    def get_discounted_price(self, obj):
        """Exactly what the buyer will be charged (see courses.pricing)."""
        return float(compute_price(obj))

    def validate_price_dzd(self, value):
        if value < PAYPART_MIN_PRICE:
            raise serializers.ValidationError(
                f"Le prix minimum est de {PAYPART_MIN_PRICE} DZD (limite du paiement en ligne Paypart).")
        return value

    def validate_discount_percent(self, value):
        if value > 100:
            raise serializers.ValidationError("La réduction doit être comprise entre 0 et 100.")
        return value

    validate_admin_discount_percent = validate_discount_percent

    def validate_cover_image(self, f):
        return validate_image(f)

    def validate_book_file(self, f):
        return validate_pdf(f)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not instance.book_file:
            data['book_file'] = None
            return data

        request = self.context.get('request')
        user = request.user if request and request.user and request.user.is_authenticated else None

        # Only admins or confirmed buyers get a download link, signed for them
        # and this book only, valid for a few hours.
        if user and can_access_book(user, instance):
            data['book_file'] = signed_media_url(
                request, f"/api/books/{instance.id}/download/", user, 'book', instance.id
            )
        else:
            # Completely conceal the PDF file location from unauthenticated or unpaid users
            data['book_file'] = None

        return data


class CouponSerializer(serializers.ModelSerializer):
    is_expired = serializers.SerializerMethodField()
    uses_left = serializers.SerializerMethodField()

    class Meta:
        model = Coupon
        fields = ['id', 'code', 'description', 'discount_percent', 'scope',
                  'valid_from', 'valid_until', 'max_uses', 'used_count',
                  'is_active', 'created_at', 'is_expired', 'uses_left']
        read_only_fields = ['used_count', 'created_at']

    def validate_code(self, value):
        return value.strip().upper()

    def validate_discount_percent(self, value):
        if not 0 < value <= 100:
            raise serializers.ValidationError("La réduction doit être comprise entre 1 et 100.")
        return value

    def validate(self, attrs):
        start = attrs.get('valid_from', getattr(self.instance, 'valid_from', None))
        end = attrs.get('valid_until', getattr(self.instance, 'valid_until', None))
        if start and end and end <= start:
            raise serializers.ValidationError("La date de fin doit être après la date de début.")
        return attrs

    def get_is_expired(self, obj):
        from django.utils import timezone
        return timezone.now() > obj.valid_until

    def get_uses_left(self, obj):
        if obj.max_uses == 0:
            return None  # unlimited
        return max(0, obj.max_uses - obj.used_count)



