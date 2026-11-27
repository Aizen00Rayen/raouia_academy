from rest_framework import generics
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

class BrandRequestListView(generics.ListAPIView):
    queryset = BrandRequest.objects.all()
    serializer_class = BrandRequestSerializer
    permission_classes = [IsAdmin]
