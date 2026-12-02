from django.contrib import admin

from .models import Lead, LeadActivity


class ActivityInline(admin.TabularInline):
    model = LeadActivity
    extra = 0
    readonly_fields = ('kind', 'actor', 'from_status', 'to_status', 'text', 'created_at')


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'phone', 'status', 'assigned_to', 'paid_at', 'created_at')
    list_filter = ('status', 'source', 'assigned_to')
    search_fields = ('full_name', 'phone', 'email', 'code')
    inlines = [ActivityInline]
