from django.urls import path

from apps.payments.views import (
    CreatePaymentOrderView,
    PaymentListView,
    ProcessRefundView,
    RazorpayWebhookView,
    RefundRequestView,
    VerifyPaymentView,
)

urlpatterns = [
    path("", PaymentListView.as_view(), name="payment-list"),
    path("create/", CreatePaymentOrderView.as_view(), name="payment-create"),
    path("verify/", VerifyPaymentView.as_view(), name="payment-verify"),
    path("webhook/", RazorpayWebhookView.as_view(), name="payment-webhook"),
    path("refunds/", RefundRequestView.as_view(), name="refund-list-create"),
    path("refunds/<int:pk>/process/", ProcessRefundView.as_view(), name="refund-process"),
]
