"""Shared role and ownership permissions.

Roles live on CustomUser.role ('admin' | 'teacher' | 'student'). Always read
the role from the database-backed request.user, never from JWT claims.
"""
from django.http import QueryDict
from rest_framework import permissions


def is_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.role == 'admin' or user.is_superuser))


def is_approved_teacher(user) -> bool:
    return bool(user and user.is_authenticated and user.role == 'teacher' and user.is_approved)


def owns_course(user, course) -> bool:
    """True if the user is the teacher of, or submitted, the course."""
    if not (user and user.is_authenticated and course is not None):
        return False
    return course.teacher_id == user.id or course.submitted_by_id == user.id


def is_payment_reviewer(user) -> bool:
    """Admins and managers check CCP receipts and approve or reject orders."""
    return bool(user and user.is_authenticated and user.is_active
                and (is_admin(user) or user.role == 'manager'))


class IsPaymentReviewer(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_payment_reviewer(request.user)


class IsAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_admin(request.user)


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user)


class IsAdminOrApprovedTeacher(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_admin(request.user) or is_approved_teacher(request.user)


class IsCourseOwnerOrAdmin(permissions.BasePermission):
    """Object-level: obj is a Training (course)."""
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user) or owns_course(request.user, obj)


class IsVideoCourseOwnerOrAdmin(permissions.BasePermission):
    """Object-level: obj is a VideoLesson."""
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user) or owns_course(request.user, obj.course)


class IsCourseChildOwnerOrAdmin(permissions.BasePermission):
    """Object-level: obj has a `course` FK (Module, CourseAttachment, ...)."""
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user) or owns_course(request.user, obj.course)


class IsAuthorOrAdmin(permissions.BasePermission):
    """Object-level: obj has a `user` FK (e.g. CourseComment)."""
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin(request.user) or obj.user_id == request.user.id


class AdminOnlyFieldsMixin:
    """Serializer mixin: silently drops `admin_only_fields` from incoming data
    unless the requesting user is an admin, so non-admins can never set them."""
    admin_only_fields: tuple = ()

    def to_internal_value(self, data):
        request = self.context.get('request')
        if (not is_admin(getattr(request, 'user', None)) and hasattr(data, 'keys')
                and any(f in data for f in self.admin_only_fields)):
            if isinstance(data, QueryDict):
                # Shallow copy: QueryDict.copy() deep-copies uploaded files (videos!).
                filtered = QueryDict(mutable=True)
                for key in data.keys():
                    if key not in self.admin_only_fields:
                        filtered.setlist(key, data.getlist(key))
                data = filtered
            else:
                data = {k: v for k, v in data.items() if k not in self.admin_only_fields}
        return super().to_internal_value(data)
