"""Authentication serializers."""
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "role")


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(choices=User.Role.choices, default=User.Role.STUDENT)

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

    def to_representation(self, user):
        refresh = RefreshToken.for_user(user)
        return {"user": UserSummarySerializer(user).data, "access": str(refresh.access_token), "refresh": str(refresh)}


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(request=self.context.get("request"), username=attrs["email"].strip().lower(), password=attrs["password"])
        if not user:
            raise serializers.ValidationError({"detail": "Email or password is incorrect."})
        if not user.is_active:
            raise serializers.ValidationError({"detail": "This account is inactive."})
        refresh = RefreshToken.for_user(user)
        return {"user": UserSummarySerializer(user).data, "access": str(refresh.access_token), "refresh": str(refresh)}
