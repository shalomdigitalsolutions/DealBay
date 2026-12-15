from rest_framework import serializers

from apps.shopping.models import (
    Cart,
    CartItem,
    Coupon,
    Order,
    OrderItem,
    Product,
    ProductCategory,
    ProductImage,
    ProductReview,
    SavedForLater,
    SellerProfile,
    Shipment,
    Wishlist,
)


class ProductCategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = ProductCategory
        fields = ("id", "name", "slug", "icon", "image_url", "parent", "sort_order", "is_active", "product_count")

    def get_product_count(self, obj):
        return obj.products.filter(status__in=["approved", "published"], is_deleted=False).count()


class SellerProfileSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    product_count = serializers.SerializerMethodField()
    featured_products = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = (
            "id",
            "user",
            "user_name",
            "store_name",
            "slug",
            "business_type",
            "owner_name",
            "contact_email",
            "contact_mobile",
            "business_address",
            "gst_number",
            "pan_number_masked",
            "bank_account_masked",
            "ifsc_code",
            "document_url",
            "description",
            "city",
            "state",
            "logo_url",
            "status",
            "is_verified",
            "rejection_reason",
            "product_count",
            "featured_products",
            "created_at",
        )
        read_only_fields = ("user", "slug", "status", "is_verified", "rejection_reason", "created_at")

    def get_product_count(self, obj):
        return obj.products.filter(status__in=["approved", "published"], is_deleted=False).count()

    def get_featured_products(self, obj):
        prods = obj.products.filter(status__in=["approved", "published"], is_deleted=False)[:3]
        return [
            {
                "id": p.id,
                "slug": p.slug,
                "title": p.title,
                "price": str(p.price),
                "primary_image": (
                    p.images.order_by("-is_primary", "sort_order", "id").first().image_url
                    if p.images.exists()
                    else "/images/placeholders/shopping.png"
                ),
            }
            for p in prods
        ]


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image_url", "alt_text", "is_primary", "sort_order")


class ProductReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    product_title = serializers.CharField(source="product.title", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)

    class Meta:
        model = ProductReview
        fields = ("id", "product", "product_title", "product_slug", "user", "user_name", "rating", "title", "comment", "created_at")
        read_only_fields = ("product", "user", "user_name", "created_at")

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    seller_name = serializers.CharField(source="seller.store_name", read_only=True)
    seller_slug = serializers.CharField(source="seller.slug", read_only=True)
    seller_city = serializers.CharField(source="seller.city", read_only=True)
    seller_verified = serializers.BooleanField(source="seller.is_verified", read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    primary_image = serializers.SerializerMethodField()
    discount_percent = serializers.IntegerField(read_only=True)
    image_urls = serializers.ListField(
        child=serializers.CharField(max_length=500), write_only=True, required=False
    )
    submit_for_approval = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "seller",
            "seller_name",
            "seller_slug",
            "seller_city",
            "seller_verified",
            "category",
            "category_name",
            "category_slug",
            "title",
            "slug",
            "brand",
            "sku",
            "description",
            "specifications",
            "variants",
            "price",
            "mrp",
            "discount_percent",
            "stock_quantity",
            "city",
            "state",
            "delivery_days",
            "return_days",
            "is_deal_of_day",
            "is_bestseller",
            "is_handloom",
            "status",
            "rejection_reason",
            "rating_avg",
            "review_count",
            "sold_count",
            "published_at",
            "images",
            "primary_image",
            "image_urls",
            "submit_for_approval",
            "created_at",
        )
        read_only_fields = (
            "seller",
            "slug",
            "status",
            "rejection_reason",
            "rating_avg",
            "review_count",
            "sold_count",
            "published_at",
            "created_at",
        )

    def get_primary_image(self, obj):
        img = obj.images.order_by("-is_primary", "sort_order", "id").first()
        return img.image_url if img else "/images/shopping/promotional/fallback-product.jpg"

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", None))
        mrp = attrs.get("mrp", getattr(self.instance, "mrp", None))
        if price is not None and price <= 0:
            raise serializers.ValidationError({"price": "Price must be greater than zero."})
        if mrp is not None and price is not None and mrp < price:
            raise serializers.ValidationError({"mrp": "MRP cannot be lower than selling price."})
        return attrs


class CartItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    product_id = serializers.IntegerField(write_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ("id", "product", "product_id", "selected_variant", "quantity", "line_total")

    def get_line_total(self, obj):
        return str(obj.product.price * obj.quantity)


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()
    mrp_total = serializers.SerializerMethodField()
    total_savings = serializers.SerializerMethodField()
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ("id", "items", "subtotal", "mrp_total", "total_savings", "item_count", "updated_at")

    def get_subtotal(self, obj):
        return str(sum(item.product.price * item.quantity for item in obj.items.select_related("product")))

    def get_mrp_total(self, obj):
        return str(sum((item.product.mrp or item.product.price) * item.quantity for item in obj.items.select_related("product")))

    def get_total_savings(self, obj):
        total = sum(
            ((item.product.mrp or item.product.price) - item.product.price) * item.quantity
            for item in obj.items.select_related("product")
        )
        return str(max(total, 0))

    def get_item_count(self, obj):
        return sum(item.quantity for item in obj.items.all())


class SavedForLaterSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)

    class Meta:
        model = SavedForLater
        fields = ("id", "product", "selected_variant", "created_at")


class WishlistSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)

    class Meta:
        model = Wishlist
        fields = ("id", "product", "created_at")


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = ("code", "description", "discount_percent", "max_discount", "min_order_amount")


class OrderItemSerializer(serializers.ModelSerializer):
    seller_name = serializers.CharField(source="seller.store_name", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    product_image = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = (
            "id",
            "product",
            "product_slug",
            "product_image",
            "seller",
            "seller_name",
            "title_snapshot",
            "selected_variant",
            "unit_price",
            "quantity",
            "line_total",
            "fulfillment_status",
        )

    def get_product_image(self, obj):
        img = obj.product.images.order_by("-is_primary", "sort_order", "id").first()
        return img.image_url if img else "/images/placeholders/shopping.png"


class ShipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shipment
        fields = ("courier_name", "tracking_number", "status", "shipped_at", "delivered_at", "notes")


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    shipment = ShipmentSerializer(read_only=True)

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "shipping_address_snapshot",
            "delivery_method",
            "coupon_code",
            "discount_amount",
            "subtotal",
            "shipping_fee",
            "total_amount",
            "status",
            "payment_status",
            "payment_method",
            "notes",
            "items",
            "shipment",
            "created_at",
        )
