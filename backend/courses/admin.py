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
