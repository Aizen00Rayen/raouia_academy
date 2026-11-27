from django.conf import settings
from rest_framework import generics
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from courses.permissions import IsAdmin
from courses.throttles import BrandRequestThrottle
from .models import BrandRequest
from .serializers import BrandRequestSerializer

class BrandRequestCreateView(generics.CreateAPIView):
    queryset = BrandRequest.objects.all()
    serializer_class = BrandRequestSerializer
    permission_classes = [AllowAny]
    throttle_classes = [BrandRequestThrottle]

    def create(self, request, *args, **kwargs):
        # The brand-building service is not part of Raouia Academy.
        if not settings.ENABLE_BRAND_REQUESTS:
            raise NotFound()
        return super().create(request, *args, **kwargs)

class BrandRequestListView(generics.ListAPIView):
    queryset = BrandRequest.objects.all()
    serializer_class = BrandRequestSerializer
    permission_classes = [IsAdmin]
