from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.exceptions import AuthenticationFailed
from .nirf_access import validate_nirf_session


ACADEMIC_ROLE_CODES = frozenset({"student", "instructor"})


def can_use_academic_login(user):
    return bool(user.role_codes & ACADEMIC_ROLE_CODES)


def can_use_staff_login(user):
    if user.is_super_admin or user.is_staff:
        return True
    # A custom staff role must itself grant a non-learner permission.
    return any(
        role.permissions.exclude(code="LEARNER_ACCESS").exists()
        for role in user.roles.exclude(code__in=ACADEMIC_ROLE_CODES)
    )


class AdDawahTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        # Custom claims in JWT
        token["username"] = user.username
        token["full_name"] = user.full_name
        token["is_active"] = user.is_active
        token["roles"] = list(user.roles.values_list("name", flat=True))

        return token

    def validate(self, attrs):
        data = super().validate(attrs)

        user = self.user

        # Add extra user info in response (besides tokens)
        data["user"] = {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "roles": list(user.roles.values_list("name", flat=True)),
            "is_active": user.is_active,
        }

        return data


class AcademicTokenObtainPairSerializer(AdDawahTokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        if not can_use_academic_login(user):
            raise AuthenticationFailed("Invalid credentials.")
        return super().get_token(user)


class StaffTokenObtainPairSerializer(AdDawahTokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        if not can_use_staff_login(user):
            raise AuthenticationFailed("Invalid credentials.")
        return super().get_token(user)


class NirfAwareTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        # This runs before SimpleJWT rotates and issues a new access token.
        validate_nirf_session(RefreshToken(attrs["refresh"]))
        return super().validate(attrs)
