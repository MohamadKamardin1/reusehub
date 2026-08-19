"""Payment endpoints (Prompt 09).

- ``POST /api/payments/initiate/``        start a ClickPesa USSD-PUSH attempt
- ``POST /api/payments/webhook/clickpesa/`` ClickPesa callback (checksum-verified)
- ``GET  /api/payments/<order_id>/status/`` local payment+order state (polling)
- ``POST /api/payments/<order_id>/verify/`` manual fallback querying ClickPesa
"""

import re

from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from orders.models import Order

from .models import Payment
from .permissions import IsOrderBuyer
from .serializers import PaymentSerializer
from .services.payment_service import (
    PaymentError,
    WebhookSignatureError,
    handle_webhook,
    initiate_payment,
    verify_payment_status,
)

TZ_PHONE_RE = re.compile(r"^255\d{9}$")


def _payment_response(payment, order: Order) -> dict:
    return {
        "payment": PaymentSerializer(payment).data if payment else None,
        "order": {
            "id": order.id,
            "status": order.status,
            "status_label": order.get_status_display(),
        },
    }


class PaymentInitiateView(APIView):
    """POST /api/payments/initiate/  {order_id, phone_number}"""

    permission_classes = [permissions.IsAuthenticated, IsOrderBuyer]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment_initiate"

    def post(self, request):
        order = get_object_or_404(
            Order.objects.filter(buyer=request.user), pk=request.data.get("order_id")
        )
        phone_number = str(request.data.get("phone_number", "")).strip()
        if not TZ_PHONE_RE.fullmatch(phone_number):
            return Response(
                {
                    "detail": (
                        "Phone number must be a Tanzanian number without +, "
                        "e.g. 255712345678."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            payment = initiate_payment(order, phone_number)
        except PaymentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        order.refresh_from_db()
        return Response(_payment_response(payment, order), status=status.HTTP_201_CREATED)


class ClickPesaWebhookView(APIView):
    """POST /api/payments/webhook/clickpesa/ — called by ClickPesa, not the app.

    Unauthenticated by design (the gateway has no token); authenticity is proven
    by the payload checksum. A failed signature check returns 403 and nothing is
    processed.
    """

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        payload = request.data if isinstance(request.data, dict) else {}
        try:
            handle_webhook(payload)
        except WebhookSignatureError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        return Response({"status": "ok"})


class PaymentStatusView(APIView):
    """GET /api/payments/<order_id>/status/ — local state for polling."""

    permission_classes = [permissions.IsAuthenticated, IsOrderBuyer]

    def get(self, request, order_id: int):
        order = get_object_or_404(Order.objects.filter(buyer=request.user), pk=order_id)
        payment = Payment.objects.filter(order=order).order_by("-created_at").first()
        return Response(_payment_response(payment, order))


class PaymentVerifyView(APIView):
    """POST /api/payments/<order_id>/verify/ — manual fallback."""

    permission_classes = [permissions.IsAuthenticated, IsOrderBuyer]

    def post(self, request, order_id: int):
        order = get_object_or_404(Order.objects.filter(buyer=request.user), pk=order_id)
        try:
            payment = verify_payment_status(order)
        except PaymentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        order.refresh_from_db()
        return Response(_payment_response(payment, order))
