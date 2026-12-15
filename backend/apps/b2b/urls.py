from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.b2b.views import (
    B2BCategoryListView,
    B2BEnquiryListCreateView,
    B2BEnquiryReplyView,
    B2BListingViewSet,
    BusinessProfileViewSet,
    QuotationRequestListCreateView,
    SubmitQuotationView,
)

router = DefaultRouter()
router.register("businesses", BusinessProfileViewSet, basename="b2b-business")
router.register("listings", B2BListingViewSet, basename="b2b-listing")

urlpatterns = [
    path("categories/", B2BCategoryListView.as_view(), name="b2b-categories"),
    path("enquiries/", B2BEnquiryListCreateView.as_view(), name="b2b-enquiries"),
    path("enquiries/<int:pk>/reply/", B2BEnquiryReplyView.as_view(), name="b2b-enquiry-reply"),
    path("quotations/requests/", QuotationRequestListCreateView.as_view(), name="b2b-rfq"),
    path("quotations/", SubmitQuotationView.as_view(), name="b2b-submit-quotation"),
    path("", include(router.urls)),
]
