from django.urls import path

from . import views

urlpatterns = [
    path('funnel/leads/', views.funnel_lead, name='funnel-lead'),
    path('crm/me/', views.me, name='crm-me'),
    path('crm/leads/', views.leads, name='crm-leads'),
    path('crm/leads/<int:pk>/', views.lead_detail, name='crm-lead'),
    path('crm/leads/<int:pk>/notes/', views.lead_note, name='crm-lead-note'),
    path('crm/leads/<int:pk>/assign/', views.lead_assign, name='crm-lead-assign'),
    path('crm/stats/', views.stats, name='crm-stats'),
    path('crm/export/', views.export, name='crm-export'),
    path('crm/team/', views.team, name='crm-team'),
    path('crm/team/<int:pk>/', views.team_member, name='crm-team-member'),
    path('crm/settings/', views.crm_settings, name='crm-settings'),
]
