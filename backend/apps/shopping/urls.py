from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.shopping.views import (
    CartItemDetailView,
    CartItemsView,
    CartMergeView,
    CartView,
    CouponValidateView,
    MyShoppingReviewsView,
    OrderActionView,
    OrderListCreateView,
    PincodeCheckView,
    ProductCategoryListView,
    ProductReviewListCreateView,
    ProductSubmitView,
    ProductTogglePauseView,
    ProductViewSet,
    SavedForLaterDeleteView,
    SavedForLaterView,
    SellerDashboardView,
    SellerDetailView,
    SellerOrderListView,
    SellerProfileView,
    SellerUpdateOrderStatusView,
    ShoppingHomeView,
    WishlistDeleteView,
    WishlistView,
)

router = DefaultRouter()
router.register("products", ProductViewSet, basename="shopping-product")

urlpatterns = [
    path("home/", ShoppingHomeView.as_view(), name="shopping-home"),
    path("categories/", ProductCategoryListView.as_view(), name="shopping-categories"),
    path("sellers/", SellerProfileView.as_view(), name="shopping-sellers"),
    path("sellers/<slug:slug>/", SellerDetailView.as_view(), name="shopping-seller-detail"),
    path("seller/dashboard/", SellerDashboardView.as_view(), name="seller-dashboard"),
    path("seller/orders/", SellerOrderListView.as_view(), name="seller-orders"),
    path("seller/orders/<int:pk>/status/", SellerUpdateOrderStatusView.as_view(), name="seller-order-status"),
    path("products/<int:pk>/submit/", ProductSubmitView.as_view(), name="product-submit"),
    path("products/<int:pk>/toggle-pause/", ProductTogglePauseView.as_view(), name="product-toggle-pause"),
    path("products/<int:product_id>/reviews/", ProductReviewListCreateView.as_view(), name="product-reviews"),
    path("reviews/mine/", MyShoppingReviewsView.as_view(), name="my-shopping-reviews"),
    path("cart/", CartView.as_view(), name="shopping-cart"),
    path("cart/items/", CartItemsView.as_view(), name="shopping-cart-items"),
    path("cart/items/<int:pk>/", CartItemDetailView.as_view(), name="shopping-cart-item-detail"),
    path("cart/merge/", CartMergeView.as_view(), name="shopping-cart-merge"),
    path("cart/saved-for-later/", SavedForLaterView.as_view(), name="shopping-saved-for-later"),
    path("cart/saved-for-later/<int:pk>/", SavedForLaterDeleteView.as_view(), name="shopping-saved-for-later-delete"),
    path("wishlist/", WishlistView.as_view(), name="shopping-wishlist"),
    path("wishlist/<int:product_id>/", WishlistDeleteView.as_view(), name="shopping-wishlist-delete"),
    path("coupons/validate/", CouponValidateView.as_view(), name="shopping-coupon-validate"),
    path("pincode/<str:pincode>/", PincodeCheckView.as_view(), name="shopping-pincode-check"),
    path("orders/", OrderListCreateView.as_view(), name="shopping-orders"),
    path("orders/<int:pk>/<str:action_type>/", OrderActionView.as_view(), name="shopping-order-action"),
    path("", include(router.urls)),
]
