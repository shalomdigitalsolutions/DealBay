import hashlib
import hmac
import uuid
from decimal import Decimal

import razorpay
from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsAdminOrModerator
from apps.notifications.services import notify_user
from apps.payments.models import Payment, Refund


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id",
            "order_reference",
            "module",
            "target_type",
            "target_id",
            "amount",
            "currency",
            "gateway",
            "razorpay_order_id",
            "razorpay_payment_id",
            "status",
            "failure_reason",
            "metadata",
            "created_at",
        )


class RefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = Refund
        fields = (
            "id",
            "payment",
            "amount",
            "reason",
            "status",
            "razorpay_refund_id",
            "processed_at",
            "created_at",
        )


def _razorpay_client():
    if settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET:
        return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
    return None


def _resolve_payable_amount(user, module: str, target_type: str, target_id: int) -> Decimal:
    """Resolve authoritative amount from database records — never trust client-supplied amounts."""
    if module == "classifieds" and target_type == "featured_ad":
        from apps.classifieds.models import ClassifiedAd

        get_object_or_404(ClassifiedAd, pk=target_id, owner=user)
        return Decimal(str(getattr(settings, "CLASSIFIED_FEATURED_FEE_INR", "199.00")))
    if module == "shopping" and target_type == "order":
        from apps.shopping.models import Order

        order = get_object_or_404(Order, pk=target_id, user=user)
        return order.total_amount
    if module == "education" and target_type == "course":
        from apps.education.models import Course

        course = get_object_or_404(Course, pk=target_id)
        return course.price
    if module == "services" and target_type == "booking":
        from apps.services.models import ServiceBooking

        booking = get_object_or_404(ServiceBooking, pk=target_id, customer=user)
        return booking.quoted_price
    raise ValidationError("Unsupported payment target.")


def _mark_target_paid(payment: Payment):
    if payment.module == "classifieds" and payment.target_type == "featured_ad":
        from django.core.cache import cache
        from apps.classifieds.models import ClassifiedAd

        ClassifiedAd.objects.filter(pk=payment.target_id).update(is_featured=True)
        cache.delete("dealbay:classifieds:active_count")
    elif payment.module == "shopping" and payment.target_type == "order":
        from apps.shopping.models import Order

        Order.objects.filter(pk=payment.target_id).update(payment_status="paid", status="confirmed")
    elif payment.module == "education" and payment.target_type == "course":
        from apps.education.models import Course, Enrollment

        course = Course.objects.filter(pk=payment.target_id).first()
        if course:
            Enrollment.objects.get_or_create(
                student=payment.user,
                course=course,
                defaults={"payment_status": "paid", "amount_paid": payment.amount},
            )
    elif payment.module == "services" and payment.target_type == "booking":
        from apps.services.models import ServiceBooking

        ServiceBooking.objects.filter(pk=payment.target_id).update(payment_status="paid")


def _mark_target_refunded(payment: Payment):
    """Sync underlying domain entity when a payment is refunded."""
    if payment.module == "classifieds" and payment.target_type == "featured_ad":
        from django.core.cache import cache
        from apps.classifieds.models import ClassifiedAd

        ClassifiedAd.objects.filter(pk=payment.target_id).update(is_featured=False)
        cache.delete("dealbay:classifieds:active_count")
    elif payment.module == "shopping" and payment.target_type == "order":
        from apps.shopping.models import Order

        Order.objects.filter(pk=payment.target_id).update(status="refunded", payment_status="refunded")
    elif payment.module == "services" and payment.target_type == "booking":
        from apps.services.models import ServiceBooking

        ServiceBooking.objects.filter(pk=payment.target_id).update(status="cancelled", payment_status="refunded")


class PaymentListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        if IsAdminOrModerator().has_permission(self.request, self):
            return Payment.objects.all()
        return Payment.objects.filter(user=self.request.user)


class CreatePaymentOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        module = request.data.get("module")
        target_type = request.data.get("target_type")
        target_id = request.data.get("target_id")
        if not module or not target_type or not target_id:
            raise ValidationError("module, target_type, and target_id are required.")

        amount = _resolve_payable_amount(request.user, module, target_type, int(target_id))
        if amount <= 0:
            raise ValidationError("Payable amount must be greater than zero.")

        existing_paid = Payment.objects.filter(
            user=request.user,
            module=module,
            target_type=target_type,
            target_id=int(target_id),
            status=Payment.Status.PAID,
        ).first()
        if existing_paid:
            raise ValidationError("Payment has already been completed for this item.")

        order_reference = f"DBY-{uuid.uuid4().hex[:12].upper()}"
        amount_paise = int(amount * 100)
        client = _razorpay_client()
        mode = "razorpay_live_test" if client else "razorpay_local_sandbox"

        if client:
            rp_order = client.order.create(
                {"amount": amount_paise, "currency": "INR", "receipt": order_reference}
            )
            rp_order_id = rp_order["id"]
        else:
            rp_order_id = f"order_test_{uuid.uuid4().hex[:14]}"

        payment = Payment.objects.create(
            user=request.user,
            order_reference=order_reference,
            module=module,
            target_type=target_type,
            target_id=int(target_id),
            amount=amount,
            currency="INR",
            gateway="razorpay",
            razorpay_order_id=rp_order_id,
            status=Payment.Status.PENDING,
            metadata={"mode": mode},
        )
        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "razorpay": {
                    "key_id": settings.RAZORPAY_KEY_ID or "rzp_test_local_sandbox",
                    "order_id": rp_order_id,
                    "amount_paise": amount_paise,
                    "currency": "INR",
                    "mode": mode,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        razorpay_order_id = request.data.get("razorpay_order_id")
        razorpay_payment_id = request.data.get("razorpay_payment_id")
        razorpay_signature = request.data.get("razorpay_signature")
        simulate_sandbox = bool(request.data.get("sandbox_confirm", False))

        if not razorpay_order_id:
            raise ValidationError("razorpay_order_id is required.")

        payment = get_object_or_404(Payment, razorpay_order_id=razorpay_order_id, user=request.user)
        if payment.status == Payment.Status.PAID:
            return Response({"message": "Payment already verified.", "payment": PaymentSerializer(payment).data})

        client = _razorpay_client()
        if client:
            if not razorpay_payment_id or not razorpay_signature:
                raise ValidationError("razorpay_payment_id and razorpay_signature are required.")
            try:
                client.utility.verify_payment_signature(
                    {
                        "razorpay_order_id": razorpay_order_id,
                        "razorpay_payment_id": razorpay_payment_id,
                        "razorpay_signature": razorpay_signature,
                    }
                )
            except Exception as exc:
                payment.status = Payment.Status.FAILED
                payment.failure_reason = str(exc)
                payment.save(update_fields=["status", "failure_reason", "updated_at"])
                return Response({"detail": "Razorpay signature verification failed."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            # Local sandbox mode: requires DEBUG=True and explicit sandbox verification signature or sandbox_confirm flag
            if not settings.DEBUG:
                return Response(
                    {"detail": "Razorpay credentials are not configured on the server."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            if not razorpay_payment_id:
                razorpay_payment_id = f"pay_test_{uuid.uuid4().hex[:14]}"
            expected_sig = hmac.new(
                settings.SECRET_KEY.encode("utf-8"),
                f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            if not simulate_sandbox and not hmac.compare_digest(expected_sig, razorpay_signature or ""):
                payment.status = Payment.Status.FAILED
                payment.failure_reason = "Invalid sandbox payment signature."
                payment.save(update_fields=["status", "failure_reason", "updated_at"])
                return Response({"detail": "Payment signature verification failed."}, status=status.HTTP_400_BAD_REQUEST)
            razorpay_signature = razorpay_signature or expected_sig

        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature = razorpay_signature
        payment.status = Payment.Status.PAID
        payment.save(update_fields=["razorpay_payment_id", "razorpay_signature", "status", "updated_at"])

        _mark_target_paid(payment)
        notify_user(
            request.user,
            category="payment",
            title="Payment Confirmed",
            message=f"Payment of ₹{payment.amount} ({payment.order_reference}) succeeded.",
            link="/dashboard/orders",
            send_email=True,
        )
        return Response({"message": "Payment verified successfully.", "payment": PaymentSerializer(payment).data})


class RazorpayWebhookView(APIView):
    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        webhook_secret = settings.RAZORPAY_WEBHOOK_SECRET
        signature = request.headers.get("X-Razorpay-Signature", "")
        if not webhook_secret:
            return Response({"detail": "Webhook secret not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        expected = hmac.new(
            webhook_secret.encode("utf-8"),
            request.body,
            hashlib.sha256,
        ).hexdigest()
        if not signature or not hmac.compare_digest(expected, signature):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_400_BAD_REQUEST)

        event = request.data.get("event")
        payload = request.data.get("payload", {})
        entity = payload.get("payment", {}).get("entity", {})
        rp_order_id = entity.get("order_id")
        rp_payment_id = entity.get("id", "")
        if rp_order_id:
            payment = Payment.objects.select_for_update().filter(razorpay_order_id=rp_order_id).first()
            if payment and event == "payment.captured" and payment.status != Payment.Status.PAID:
                payment.status = Payment.Status.PAID
                payment.razorpay_payment_id = rp_payment_id
                payment.save(update_fields=["status", "razorpay_payment_id", "updated_at"])
                _mark_target_paid(payment)
            elif payment and event == "payment.failed" and payment.status != Payment.Status.PAID:
                payment.status = Payment.Status.FAILED
                payment.failure_reason = entity.get("error_description", "Payment failed")
                payment.save(update_fields=["status", "failure_reason", "updated_at"])
        if event == "refund.processed":
            rf_entity = payload.get("refund", {}).get("entity", {})
            rf_pay_id = rf_entity.get("payment_id")
            if rf_pay_id:
                payment = Payment.objects.select_for_update().filter(razorpay_payment_id=rf_pay_id).first()
                if payment and payment.status != Payment.Status.REFUNDED:
                    payment.status = Payment.Status.REFUNDED
                    payment.save(update_fields=["status", "updated_at"])
                    _mark_target_refunded(payment)
                    Refund.objects.filter(payment=payment).exclude(status=Refund.Status.PROCESSED).update(
                        status=Refund.Status.PROCESSED,
                        razorpay_refund_id=rf_entity.get("id", ""),
                        processed_at=timezone.now(),
                    )
        return Response({"status": "ok"})


class RefundRequestView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = RefundSerializer

    def get_queryset(self):
        if IsAdminOrModerator().has_permission(self.request, self):
            return Refund.objects.all()
        return Refund.objects.filter(requested_by=self.request.user)

    def create(self, request, *args, **kwargs):
        payment_id = request.data.get("payment_id")
        reason = (request.data.get("reason") or "").strip()
        if not payment_id or not reason:
            raise ValidationError("payment_id and reason are required.")
        payment = get_object_or_404(Payment, pk=payment_id, user=request.user)
        if payment.status != Payment.Status.PAID:
            raise ValidationError("Only paid transactions are eligible for refunds.")
        if Refund.objects.filter(payment=payment, status__in=["requested", "approved", "processed"]).exists():
            raise ValidationError("A refund request already exists for this payment.")
        refund = Refund.objects.create(
            payment=payment,
            requested_by=request.user,
            amount=payment.amount,
            reason=reason,
        )
        return Response(RefundSerializer(refund).data, status=status.HTTP_201_CREATED)


class ProcessRefundView(APIView):
    permission_classes = [IsAdminOrModerator]

    @transaction.atomic
    def post(self, request, pk):
        refund = get_object_or_404(Refund.objects.select_for_update().select_related("payment"), pk=pk)
        if refund.status in (Refund.Status.PROCESSED, Refund.Status.REJECTED):
            raise ValidationError(f"Refund has already been {refund.status}.")
        action_choice = request.data.get("action")
        if action_choice not in ("approve", "reject"):
            raise ValidationError("action must be 'approve' or 'reject'.")
        if action_choice == "approve":
            if refund.payment.status == Payment.Status.REFUNDED:
                raise ValidationError("Associated payment has already been refunded.")
            refund.status = Refund.Status.PROCESSED
            refund.processed_by = request.user
            refund.processed_at = timezone.now()
            refund.razorpay_refund_id = f"rfnd_test_{uuid.uuid4().hex[:12]}"
            refund.payment.status = Payment.Status.REFUNDED
            refund.payment.save(update_fields=["status", "updated_at"])
            _mark_target_refunded(refund.payment)
        else:
            refund.status = Refund.Status.REJECTED
            refund.processed_by = request.user
            refund.processed_at = timezone.now()
        refund.save()
        notify_user(
            refund.requested_by,
            category="payment",
            title=f"Refund {refund.status.title()}",
            message=f"Your refund request of ₹{refund.amount} has been {refund.status}.",
            link="/dashboard/orders",
        )
        return Response(RefundSerializer(refund).data)
