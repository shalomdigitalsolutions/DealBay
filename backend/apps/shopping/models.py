from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, SoftDeleteModel, TimeStampedModel


class ProductCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    parent = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="children"
    )
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "product_categories"
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class SellerProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_profile"
    )
    store_name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    business_type = models.CharField(max_length=60, default="Proprietorship", blank=True)
    owner_name = models.CharField(max_length=150, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_mobile = models.CharField(max_length=20, blank=True)
    business_address = models.TextField(blank=True)
    gst_number = models.CharField(max_length=30, blank=True)
    pan_number_masked = models.CharField(max_length=20, blank=True)
    bank_account_masked = models.CharField(max_length=30, blank=True)
    ifsc_code = models.CharField(max_length=20, blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    logo_url = models.CharField(max_length=500, blank=True)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "seller_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return self.store_name


class Product(SoftDeleteModel):
    seller = models.ForeignKey(SellerProfile, on_delete=models.CASCADE, related_name="products")
    category = models.ForeignKey(ProductCategory, on_delete=models.PROTECT, related_name="products")
    title = models.CharField(max_length=220, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    brand = models.CharField(max_length=100, blank=True, db_index=True)
    sku = models.CharField(max_length=60, blank=True)
    description = models.TextField()
    specifications = models.JSONField(default=dict, blank=True)
    variants = models.JSONField(default=list, blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, db_index=True)
    mrp = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    stock_quantity = models.PositiveIntegerField(default=1)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    delivery_days = models.PositiveSmallIntegerField(default=3)
    return_days = models.PositiveSmallIntegerField(default=7)
    is_deal_of_day = models.BooleanField(default=False, db_index=True)
    is_bestseller = models.BooleanField(default=False, db_index=True)
    is_handloom = models.BooleanField(default=False, db_index=True)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.DRAFT, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    sold_count = models.PositiveIntegerField(default=0)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "products"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "category", "price"]),
            models.Index(fields=["city", "status"]),
        ]

    def __str__(self):
        return self.title

    @property
    def discount_percent(self) -> int:
        if self.mrp and self.mrp > self.price and self.mrp > 0:
            return int(round(((self.mrp - self.price) / self.mrp) * 100))
        return 0


class ProductImage(TimeStampedModel):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image_url = models.CharField(max_length=500)
    alt_text = models.CharField(max_length=180, blank=True)
    is_primary = models.BooleanField(default=False)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "product_images"
        ordering = ["-is_primary", "sort_order", "id"]


class Coupon(TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    description = models.CharField(max_length=200, blank=True)
    discount_percent = models.PositiveSmallIntegerField(default=10)
    max_discount = models.DecimalField(max_digits=10, decimal_places=2, default=500)
    min_order_amount = models.DecimalField(max_digits=10, decimal_places=2, default=499)
    is_active = models.BooleanField(default=True, db_index=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "shopping_coupons"

    def __str__(self):
        return self.code


class Cart(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cart")

    class Meta:
        db_table = "carts"


class CartItem(TimeStampedModel):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="cart_items")
    selected_variant = models.CharField(max_length=160, blank=True, default="")
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        db_table = "cart_items"
        unique_together = ("cart", "product", "selected_variant")


class SavedForLater(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_for_later_items")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="saved_for_later_by")
    selected_variant = models.CharField(max_length=160, blank=True, default="")

    class Meta:
        db_table = "saved_for_later"
        unique_together = ("user", "product", "selected_variant")


class Wishlist(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist_items")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="wishlisted_by")

    class Meta:
        db_table = "wishlists"
        unique_together = ("user", "product")


class Order(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Pending Payment"
        CONFIRMED = "confirmed", "Confirmed"
        PACKED = "packed", "Packed"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"
        RETURN_REQUESTED = "return_requested", "Return Requested"
        REFUNDED = "refunded", "Refunded"

    order_number = models.CharField(max_length=40, unique=True, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders")
    shipping_address_snapshot = models.JSONField(default=dict)
    delivery_method = models.CharField(max_length=40, default="standard")
    coupon_code = models.CharField(max_length=40, blank=True)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING_PAYMENT, db_index=True)
    payment_status = models.CharField(max_length=30, default="pending", db_index=True)
    payment_method = models.CharField(max_length=40, default="razorpay")
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "orders"
        ordering = ["-created_at"]


class OrderItem(TimeStampedModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="order_items")
    seller = models.ForeignKey(SellerProfile, on_delete=models.PROTECT, related_name="order_items")
    title_snapshot = models.CharField(max_length=220)
    selected_variant = models.CharField(max_length=160, blank=True, default="")
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField()
    line_total = models.DecimalField(max_digits=12, decimal_places=2)
    fulfillment_status = models.CharField(max_length=30, default="pending")

    class Meta:
        db_table = "order_items"


class Shipment(TimeStampedModel):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name="shipment")
    courier_name = models.CharField(max_length=100, default="DealBay Express Logistics")
    tracking_number = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=40, default="preparing")
    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "shipments"


class ProductReview(TimeStampedModel):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="product_reviews")
    order = models.ForeignKey(Order, on_delete=models.SET_NULL, null=True, blank=True)
    rating = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=160, blank=True)
    comment = models.TextField()

    class Meta:
        db_table = "product_reviews"
        unique_together = ("product", "user")
        ordering = ["-created_at"]
