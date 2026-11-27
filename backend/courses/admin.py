from django.contrib import admin
from .models import AuditLog, Training


@admin.register(Training)
class TrainingAdmin(admin.ModelAdmin):
    list_display = ('title', 'price_dzd', 'start_date', 'duration')
    search_fields = ('title', 'description')
    list_filter = ('start_date',)


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    """Read-only: audit entries can't be edited or deleted from the admin."""
    list_display = ('created_at', 'actor_username', 'action', 'target_type', 'target_id', 'ip_address')
    list_filter = ('action',)
    search_fields = ('actor_username', 'action', 'target_id')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


from .models import CourseAttachment, Module  # noqa: E402


@admin.register(Module)
class ModuleAdmin(admin.ModelAdmin):
    list_display = ('title', 'course', 'order')
    list_filter = ('course',)
    ordering = ('course', 'order')


@admin.register(CourseAttachment)
class CourseAttachmentAdmin(admin.ModelAdmin):
    list_display = ('title', 'course', 'order', 'created_at')
    list_filter = ('course',)


from .models import Payment, PaymentSettings  # noqa: E402


@admin.register(PaymentSettings)
class PaymentSettingsAdmin(admin.ModelAdmin):
    list_display = ('holder_name', 'ccp_account', 'rip', 'updated_at')


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ('redirection_tag', 'user', 'item_type', 'item_id', 'amount', 'method', 'status', 'created_at')
    list_filter = ('status', 'method')
    search_fields = ('redirection_tag', 'user__username', 'user__email')
    readonly_fields = ('receipt',)
