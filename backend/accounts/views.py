"""Authentication and user-profile API views."""

from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    TokenResponseSerializer,
    UpdateProfileSerializer,
    UserSerializer,
)


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)
        payload = TokenResponseSerializer(
            {"refresh": str(refresh), "access": str(refresh.access_token)}
        ).data
        from auditlog.services import AuditLogService

        AuditLogService.log(
            actor=user,
            action=AuditLogService.Action.REGISTER,
            target=user,
            description=f"New account registered: {user.email}",
            request=request,
        )
        return Response(payload, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        try:
            serializer.is_valid(raise_exception=True)
        except Exception:
            from auditlog.services import AuditLogService

            AuditLogService.log(
                actor=None,
                action=AuditLogService.Action.LOGIN_FAILED,
                target=None,
                description=f"Failed login attempt for {request.data.get('email', '')}",
                request=request,
            )
            raise
        user = serializer.validated_data["user"]

        refresh = RefreshToken.for_user(user)
        payload = TokenResponseSerializer(
            {"refresh": str(refresh), "access": str(refresh.access_token)}
        ).data
        from auditlog.services import AuditLogService

        AuditLogService.log(
            actor=user,
            action=AuditLogService.Action.LOGIN,
            target=user,
            description=f"User logged in: {user.email}",
            request=request,
        )
        return Response(payload)


class LogoutView(APIView):
    """Blacklist the supplied refresh token."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            RefreshToken(refresh_token).blacklist()
        except (TokenError, AttributeError):
            return Response(
                {"detail": "Invalid or already blacklisted refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        from auditlog.services import AuditLogService

        AuditLogService.log(
            actor=request.user,
            action=AuditLogService.Action.LOGOUT,
            target=request.user,
            description=f"User logged out: {request.user.email}",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    """Read and update the authenticated user's own profile."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        profile = request.user.profile
        serializer = UpdateProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        before = {
            "full_name": profile.full_name,
            "address": profile.address,
            "phone_number": profile.phone_number,
        }
        serializer.save()
        from auditlog.services import AuditLogService

        AuditLogService.log(
            actor=request.user,
            action=AuditLogService.Action.PROFILE_UPDATE,
            target=profile,
            description=f"Profile updated for {request.user.email}",
            request=request,
            before=before,
            after=serializer.validated_data,
        )
        return Response(UserSerializer(request.user).data)
