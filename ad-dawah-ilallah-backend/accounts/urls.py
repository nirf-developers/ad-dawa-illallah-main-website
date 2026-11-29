from django.urls import path, include
from rest_framework.routers import DefaultRouter
from accounts.views import UserViewSet, RoleViewSet, PermissionViewSet
from accounts.auth_views import LoginView, StaffLoginView, RefreshTokenView, LogoutView
from accounts.password_reset_views import ForgotPasswordView, ResetPasswordView
from accounts.nirf_views import nirf_status, nirf_start, nirf_callback, nirf_backchannel


router = DefaultRouter()
router.register("users", UserViewSet, basename="users")
router.register("roles", RoleViewSet, basename="roles")
router.register("permissions", PermissionViewSet, basename="permissions")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="token_obtain_pair"),
    path("auth/login/mihwar7k2m/", StaffLoginView.as_view(), name="staff_token_obtain_pair"),
    path("auth/nirf/status/", nirf_status, name="nirf_status"),
    path("auth/nirf/start/", nirf_start, name="nirf_start"),
    path("auth/nirf/callback/", nirf_callback, name="nirf_callback"),
    path("auth/nirf/backchannel/", nirf_backchannel, name="nirf_backchannel"),
    path("auth/refresh/", RefreshTokenView.as_view(), name="token_refresh"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("auth/forgot-password/", ForgotPasswordView.as_view(), name="forgot_password"),
    path("auth/reset-password/", ResetPasswordView.as_view(), name="reset_password"),
    path("", include(router.urls)),
]
