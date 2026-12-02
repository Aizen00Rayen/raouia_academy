"""
URL configuration for raouia_academy project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('api/', include('courses.urls')),
    path('api/', include('users.urls')),
    path('api/', include('crm.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# The Django admin has no second factor, so it is off in production unless
# DJANGO_ADMIN_ENABLED=True (and then only on its hard-to-guess path).
if settings.DJANGO_ADMIN_ENABLED:
    urlpatterns.insert(0, path(settings.DJANGO_ADMIN_URL, admin.site.urls))
