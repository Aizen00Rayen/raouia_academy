from rest_framework import serializers
from .models import BrandRequest


class BrandRequestSerializer(serializers.ModelSerializer):
    description = serializers.CharField(max_length=5000, trim_whitespace=True)

    class Meta:
        model = BrandRequest
        fields = '__all__'
        read_only_fields = ('id', 'created_at')

    def validate_phone(self, value):
        import re
        value = value.strip()
        if not re.fullmatch(r'[0-9+()\s.-]{6,20}', value):
            raise serializers.ValidationError("Numéro de téléphone invalide.")
        return value
