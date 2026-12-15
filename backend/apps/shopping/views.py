import uuid
from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, F, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole, UserAddress
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user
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
from apps.shopping.serializers import (
    CartSerializer,
    CouponSerializer,
    OrderSerializer,
    ProductCategorySerializer,
    ProductReviewSerializer,
    ProductSerializer,
    SavedForLaterSerializer,
    SellerProfileSerializer,
    WishlistSerializer,
)


def _compute_coupon_discount(coupon_code: str, subtotal: Decimal) -> tuple[str, Decimal]:
    if not coupon_code:
        return "", Decimal("0.00")
    code = coupon_code.strip().upper()
    coupon = Coupon.objects.filter(code=code, is_active=True).first()
    if not coupon:
        raise ValidationError(f"Coupon '{code}' is invalid or inactive.")
    if coupon.expires_at and coupon.expires_at < timezone.now():
        raise ValidationError(f"Coupon '{code}' has expired.")
    if subtotal < coupon.min_order_amount:
        raise ValidationError(f"Minimum order amount of ₹{coupon.min_order_amount} required for coupon '{code}'.")
    raw_discount = (subtotal * Decimal(coupon.discount_percent)) / Decimal("100")
    discount = min(raw_discount, coupon.max_discount).quantize(Decimal("0.01"))
    return code, discount


class ProductCategoryListView(generics.ListCreateAPIView):
    serializer_class = ProductCategorySerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [IsAdminOrModerator()]

    def get_queryset(self):
        return ProductCategory.objects.filter(is_active=True)


class ShoppingHomeView(APIView):
    """Dedicated aggregate endpoint for the independent DealBay Shopping homepage."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        base_qs = (
            Product.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_deleted=False)
            .select_related("category", "seller")
            .prefetch_related("images")
        )
        categories = ProductCategory.objects.filter(is_active=True)
        deals = base_qs.filter(is_deal_of_day=True)[:8]
        if not deals:
            deals = base_qs.filter(mrp__gt=F("price"))[:8]
        bestsellers = base_qs.filter(is_bestseller=True)[:8]
        if not bestsellers:
            bestsellers = base_qs.order_by("-sold_count", "-rating_avg")[:8]
        electronics = base_qs.filter(category__slug__in=["electronics", "mobiles", "laptops", "appliances"])[:8]
        fashion = base_qs.filter(category__slug__in=["fashion", "mens-clothing", "womens-clothing", "sarees", "footwear", "fashion-handloom"])[:8]
        home_kitchen = base_qs.filter(category__slug__in=["home-kitchen", "furniture", "appliances"])[:8]
        handloom = base_qs.filter(Q(is_handloom=True) | Q(category__slug__in=["organic-groceries", "grocery"]))[:8]
        sellers = SellerProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)[:6]
        recent = base_qs.order_by("-published_at", "-created_at")[:8]
        coupons = Coupon.objects.filter(is_active=True)[:4]

        ctx = {"request": request}
        return Response(
            {
                "categories": ProductCategorySerializer(categories, many=True).data,
                "deals_of_the_day": ProductSerializer(deals, many=True, context=ctx).data,
                "best_sellers": ProductSerializer(bestsellers, many=True, context=ctx).data,
                "electronics": ProductSerializer(electronics, many=True, context=ctx).data,
                "fashion": ProductSerializer(fashion, many=True, context=ctx).data,
                "home_kitchen": ProductSerializer(home_kitchen, many=True, context=ctx).data,
                "handloom_local": ProductSerializer(handloom, many=True, context=ctx).data,
                "featured_sellers": SellerProfileSerializer(sellers, many=True).data,
                "recent_products": ProductSerializer(recent, many=True, context=ctx).data,
                "coupons": CouponSerializer(coupons, many=True).data,
            }
        )


class SellerProfileView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        if request.query_params.get("mine") == "1":
            if not request.user.is_authenticated:
                raise PermissionDenied("Authentication required.")
            seller = SellerProfile.objects.filter(user=request.user).first()
            return Response(SellerProfileSerializer(seller).data if seller else None)
        sellers = SellerProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        return Response({"results": SellerProfileSerializer(sellers, many=True).data})

    @transaction.atomic
    def post(self, request):
        existing = SellerProfile.objects.filter(user=request.user).first()
        if existing:
            serializer = SellerProfileSerializer(existing, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            seller = serializer.save(status=ApprovalStatus.PENDING_REVIEW, is_verified=False)
        else:
            serializer = SellerProfileSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            base_slug = slugify(serializer.validated_data["store_name"])[:150] or "seller"
            slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
            seller = serializer.save(
                user=request.user,
                slug=slug,
                owner_name=serializer.validated_data.get("owner_name") or request.user.full_name,
                contact_email=serializer.validated_data.get("contact_email") or request.user.email,
                contact_mobile=serializer.validated_data.get("contact_mobile") or request.user.mobile,
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(code="seller", defaults={"name": "Seller", "requires_verification": True})
            UserRole.objects.get_or_create(user=request.user, role=role, defaults={"status": UserRole.Status.PENDING})

        upsert_submission(
            user=request.user,
            module="shopping",
            target_type="seller_profile",
            target_id=seller.id,
            title_snapshot=f"Seller: {seller.store_name}",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(SellerProfileSerializer(seller).data, status=status.HTTP_201_CREATED)


class SellerDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = SellerProfileSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return SellerProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)


class SellerDashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        seller = SellerProfile.objects.filter(user=request.user).first()
        if not seller:
            return Response({"has_seller_profile": False, "seller": None})

        prods = Product.objects.filter(seller=seller)
        orders = Order.objects.filter(items__seller=seller).distinct()
        revenue = (
            OrderItem.objects.filter(
                seller=seller,
                order__status__in=[Order.Status.CONFIRMED, Order.Status.PACKED, Order.Status.SHIPPED, Order.Status.DELIVERED],
            ).aggregate(total=Sum("line_total"))["total"]
            or Decimal("0.00")
        )
        return Response(
            {
                "has_seller_profile": True,
                "seller": SellerProfileSerializer(seller).data,
                "stats": {
                    "total_products": prods.count(),
                    "published_products": prods.filter(status__in=PUBLIC_LISTING_STATUSES).count(),
                    "pending_products": prods.filter(status__in=[ApprovalStatus.PENDING_REVIEW, ApprovalStatus.UNDER_REVIEW]).count(),
                    "rejected_products": prods.filter(status=ApprovalStatus.REJECTED).count(),
                    "draft_products": prods.filter(status=ApprovalStatus.DRAFT).count(),
                    "total_orders": orders.count(),
                    "pending_orders": orders.filter(status__in=[Order.Status.PENDING_PAYMENT, Order.Status.CONFIRMED, Order.Status.PACKED]).count(),
                    "completed_orders": orders.filter(status=Order.Status.DELIVERED).count(),
                    "total_revenue_inr": str(revenue),
                },
                "recent_orders": OrderSerializer(orders[:5], many=True).data,
            }
        )


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    lookup_value_regex = r"[^/]+"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_object(self):
        queryset = self.filter_queryset(self.get_queryset())
        lookup = self.kwargs.get(self.lookup_field, "")
        if str(lookup).isdigit():
            obj = get_object_or_404(queryset, pk=int(lookup))
        else:
            obj = get_object_or_404(queryset, slug=lookup)
        self.check_object_permissions(self.request, obj)
        return obj

    def get_queryset(self):
        user = self.request.user
        mine = self.request.query_params.get("mine") == "1"
        if mine and user.is_authenticated:
            qs = Product.objects.filter(seller__user=user).select_related("category", "seller").prefetch_related("images")
        elif IsAdminOrModerator().has_permission(self.request, self):
            qs = Product.objects.select_related("category", "seller").prefetch_related("images")
        else:
            qs = Product.objects.filter(status__in=PUBLIC_LISTING_STATUSES).select_related("category", "seller").prefetch_related("images")

        params = self.request.query_params
        if params.get("category"):
            cat = params["category"]
            if cat.isdigit():
                qs = qs.filter(category_id=int(cat))
            elif cat == "fashion":
                qs = qs.filter(category__slug__in=["fashion", "mens-clothing", "womens-clothing", "sarees", "footwear", "fashion-handloom"])
            elif cat == "electronics":
                qs = qs.filter(category__slug__in=["electronics", "mobiles", "laptops", "appliances"])
            else:
                qs = qs.filter(category__slug=cat)
        if params.get("brand"):
            qs = qs.filter(brand__icontains=params["brand"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("min_price"):
            qs = qs.filter(price__gte=params["min_price"])
        if params.get("max_price"):
            qs = qs.filter(price__lte=params["max_price"])
        if params.get("min_rating"):
            qs = qs.filter(rating_avg__gte=params["min_rating"])
        if params.get("in_stock") in ("1", "true"):
            qs = qs.filter(stock_quantity__gt=0)
        if params.get("is_deal") in ("1", "true"):
            qs = qs.filter(is_deal_of_day=True)
        if params.get("is_bestseller") in ("1", "true"):
            qs = qs.filter(is_bestseller=True)
        if params.get("is_handloom") in ("1", "true"):
            qs = qs.filter(is_handloom=True)
        if params.get("seller"):
            qs = qs.filter(seller__slug=params["seller"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(brand__icontains=q)
                | Q(description__icontains=q)
                | Q(category__name__icontains=q)
            )
        if params.get("min_discount"):
            min_disc = int(params["min_discount"])
            matching_ids = [p.id for p in qs if p.discount_percent >= min_disc]
            qs = qs.filter(id__in=matching_ids)

        sort = params.get("sort", "newest")
        if sort == "price_asc":
            qs = qs.order_by("price")
        elif sort == "price_desc":
            qs = qs.order_by("-price")
        elif sort == "rating":
            qs = qs.order_by("-rating_avg", "-review_count")
        elif sort == "popularity":
            qs = qs.order_by("-sold_count", "-review_count", "-rating_avg")
        else:
            qs = qs.order_by("-created_at")
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        seller = SellerProfile.objects.filter(user=request.user).first()
        if not seller:
            raise ValidationError("Please complete your Seller registration before adding products.")
        if seller.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your Seller account is pending admin verification before listing products.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image_urls = serializer.validated_data.pop("image_urls", [])
        submit_flag = serializer.validated_data.pop("submit_for_approval", True)

        base_slug = slugify(serializer.validated_data["title"])[:180] or "product"
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
        target_status = ApprovalStatus.PENDING_REVIEW if submit_flag else ApprovalStatus.DRAFT
        product = serializer.save(seller=seller, slug=slug, status=target_status)

        for idx, url in enumerate(image_urls):
            ProductImage.objects.create(product=product, image_url=url, is_primary=(idx == 0), sort_order=idx)

        upsert_submission(
            user=request.user,
            module="shopping",
            target_type="product",
            target_id=product.id,
            title_snapshot=product.title,
            status=target_status,
        )
        return Response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.seller.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("You do not have permission to edit this product.")

        partial = kwargs.pop("partial", False)
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        image_urls = serializer.validated_data.pop("image_urls", None)
        submit_flag = serializer.validated_data.pop("submit_for_approval", None)

        important_changed = any(
            k in serializer.validated_data for k in ("title", "description", "price", "category", "brand")
        ) or (image_urls is not None)

        product = serializer.save()
        if image_urls is not None:
            product.images.all().delete()
            for idx, url in enumerate(image_urls):
                ProductImage.objects.create(product=product, image_url=url, is_primary=(idx == 0), sort_order=idx)

        if submit_flag is True or (product.status in PUBLIC_LISTING_STATUSES and important_changed):
            product.status = ApprovalStatus.PENDING_REVIEW
            product.save(update_fields=["status", "updated_at"])
            upsert_submission(
                user=product.seller.user,
                module="shopping",
                target_type="product",
                target_id=product.id,
                title_snapshot=product.title,
                status=ApprovalStatus.PENDING_REVIEW,
            )
        return Response(ProductSerializer(product).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.seller.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("You cannot delete this product.")
        instance.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductSubmitView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk, seller__user=request.user)
        product.status = ApprovalStatus.PENDING_REVIEW
        product.rejection_reason = ""
        product.save(update_fields=["status", "rejection_reason", "updated_at"])
        upsert_submission(
            user=request.user,
            module="shopping",
            target_type="product",
            target_id=product.id,
            title_snapshot=product.title,
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(ProductSerializer(product).data)


class ProductTogglePauseView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk, seller__user=request.user)
        if product.status == ApprovalStatus.PUBLISHED:
            product.status = ApprovalStatus.PAUSED
        elif product.status == ApprovalStatus.PAUSED:
            product.status = ApprovalStatus.PUBLISHED
        else:
            raise ValidationError("Only published or paused products can be toggled.")
        product.save(update_fields=["status", "updated_at"])
        return Response(ProductSerializer(product).data)


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        return Response(CartSerializer(cart).data)


class CartItemsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        product_id = request.data.get("product_id")
        quantity = int(request.data.get("quantity", 1))
        selected_variant = (request.data.get("selected_variant") or "").strip()[:160]
        if not product_id or quantity < 1:
            raise ValidationError("Valid product_id and quantity >= 1 are required.")
        product = get_object_or_404(Product, pk=product_id, status__in=PUBLIC_LISTING_STATUSES)
        if product.stock_quantity < quantity:
            raise ValidationError(f"Only {product.stock_quantity} unit(s) available in stock.")
        cart, _ = Cart.objects.get_or_create(user=request.user)
        item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            selected_variant=selected_variant,
            defaults={"quantity": quantity},
        )
        if not created:
            new_qty = item.quantity + quantity
            if product.stock_quantity < new_qty:
                raise ValidationError(f"Only {product.stock_quantity} unit(s) available in stock.")
            item.quantity = new_qty
            item.save(update_fields=["quantity", "updated_at"])
        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)


class CartMergeView(APIView):
    """Merge guest browser cart items into authenticated user cart without duplication."""

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        items = request.data.get("items", [])
        if not isinstance(items, list):
            raise ValidationError("items must be a list.")
        cart, _ = Cart.objects.get_or_create(user=request.user)
        for entry in items:
            pid = entry.get("product_id")
            qty = max(1, int(entry.get("quantity", 1)))
            variant = (entry.get("selected_variant") or "").strip()[:160]
            product = Product.objects.filter(pk=pid, status__in=PUBLIC_LISTING_STATUSES).first()
            if not product or product.stock_quantity < 1:
                continue
            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                product=product,
                selected_variant=variant,
                defaults={"quantity": min(qty, product.stock_quantity)},
            )
            if not created:
                cart_item.quantity = min(max(cart_item.quantity, qty), product.stock_quantity)
                cart_item.save(update_fields=["quantity", "updated_at"])
        return Response(CartSerializer(cart).data)


class CartItemDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        item = get_object_or_404(CartItem, pk=pk, cart__user=request.user)
        quantity = int(request.data.get("quantity", 1))
        if quantity < 1:
            item.delete()
        else:
            if item.product.stock_quantity < quantity:
                raise ValidationError(f"Only {item.product.stock_quantity} unit(s) available in stock.")
            item.quantity = quantity
            item.save(update_fields=["quantity", "updated_at"])
        return Response(CartSerializer(item.cart).data)

    def delete(self, request, pk):
        item = get_object_or_404(CartItem, pk=pk, cart__user=request.user)
        cart = item.cart
        item.delete()
        return Response(CartSerializer(cart).data)


class SavedForLaterView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        items = SavedForLater.objects.filter(user=request.user).select_related("product__category", "product__seller")
        return Response({"results": SavedForLaterSerializer(items, many=True).data})

    @transaction.atomic
    def post(self, request):
        cart_item_id = request.data.get("cart_item_id")
        if cart_item_id:
            ci = get_object_or_404(CartItem, pk=cart_item_id, cart__user=request.user)
            SavedForLater.objects.get_or_create(
                user=request.user, product=ci.product, selected_variant=ci.selected_variant
            )
            ci.delete()
        elif request.data.get("move_to_cart_id"):
            saved = get_object_or_404(SavedForLater, pk=request.data["move_to_cart_id"], user=request.user)
            cart, _ = Cart.objects.get_or_create(user=request.user)
            CartItem.objects.get_or_create(
                cart=cart, product=saved.product, selected_variant=saved.selected_variant, defaults={"quantity": 1}
            )
            saved.delete()
        else:
            raise ValidationError("cart_item_id or move_to_cart_id is required.")
        items = SavedForLater.objects.filter(user=request.user).select_related("product__category", "product__seller")
        return Response({"results": SavedForLaterSerializer(items, many=True).data})


class SavedForLaterDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        SavedForLater.objects.filter(pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        items = Wishlist.objects.filter(user=request.user).select_related("product__category", "product__seller")
        return Response({"results": WishlistSerializer(items, many=True).data})

    def post(self, request):
        product_id = request.data.get("product_id")
        product = get_object_or_404(Product, pk=product_id, status__in=PUBLIC_LISTING_STATUSES)
        item, _ = Wishlist.objects.get_or_create(user=request.user, product=product)
        return Response(WishlistSerializer(item).data, status=status.HTTP_201_CREATED)


class WishlistDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, product_id):
        Wishlist.objects.filter(user=request.user, product_id=product_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CouponValidateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        code = request.data.get("code", "")
        subtotal = Decimal(str(request.data.get("subtotal", "0")))
        clean_code, discount = _compute_coupon_discount(code, subtotal)
        return Response({"code": clean_code, "discount_amount": str(discount)})


class PincodeCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pincode):
        pin = pincode.strip()
        if len(pin) != 6 or not pin.isdigit():
            raise ValidationError("Enter a valid 6-digit Indian PIN code.")
        express_prefixes = ("50", "56", "40", "60", "11", "41")
        days = 2 if pin.startswith(express_prefixes) else 4
        return Response(
            {
                "pincode": pin,
                "serviceable": True,
                "estimated_days": days,
                "cod_eligible": True,
                "message": f"Delivery available to {pin} in {days}-{days + 1} business days.",
            }
        )


class OrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product__images", "shipment")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        cart_items = list(cart.items.select_related("product__seller"))
        if not cart_items:
            raise ValidationError("Your cart is empty.")

        address_id = request.data.get("address_id")
        if address_id:
            addr = get_object_or_404(UserAddress, pk=address_id, user=request.user)
            address_snapshot = {
                "full_name": addr.full_name,
                "phone": addr.phone,
                "address_line1": addr.address_line1,
                "address_line2": addr.address_line2,
                "city": addr.city,
                "state": addr.state,
                "pincode": addr.pincode,
            }
        else:
            address_snapshot = request.data.get("shipping_address")
            if not isinstance(address_snapshot, dict) or not address_snapshot.get("city") or not address_snapshot.get("pincode"):
                raise ValidationError("A valid shipping address is required.")

        subtotal = Decimal("0.00")
        for item in cart_items:
            product = Product.objects.select_for_update().get(pk=item.product_id)
            if product.stock_quantity < item.quantity:
                raise ValidationError(f"Insufficient stock for {product.title}.")
            subtotal += product.price * item.quantity

        coupon_code, discount_amount = _compute_coupon_discount(request.data.get("coupon_code", ""), subtotal)
        delivery_method = request.data.get("delivery_method", "standard")
        if delivery_method == "express":
            shipping_fee = Decimal("99.00")
        else:
            shipping_fee = Decimal("0.00") if subtotal >= Decimal("999.00") else Decimal("49.00")

        total_amount = max(Decimal("1.00"), subtotal - discount_amount + shipping_fee)

        order = Order.objects.create(
            order_number=f"ORD-{uuid.uuid4().hex[:10].upper()}",
            user=request.user,
            shipping_address_snapshot=address_snapshot,
            delivery_method=delivery_method,
            coupon_code=coupon_code,
            discount_amount=discount_amount,
            subtotal=subtotal,
            shipping_fee=shipping_fee,
            total_amount=total_amount,
            status=Order.Status.PENDING_PAYMENT,
            payment_status="pending",
            payment_method=request.data.get("payment_method", "razorpay"),
            notes=request.data.get("notes", ""),
        )

        notified_sellers = set()
        for item in cart_items:
            product = item.product
            line_total = product.price * item.quantity
            OrderItem.objects.create(
                order=order,
                product=product,
                seller=product.seller,
                title_snapshot=product.title,
                selected_variant=item.selected_variant,
                unit_price=product.price,
                quantity=item.quantity,
                line_total=line_total,
            )
            Product.objects.filter(pk=product.pk).update(
                stock_quantity=F("stock_quantity") - item.quantity,
                sold_count=F("sold_count") + item.quantity,
            )
            if product.seller.user_id not in notified_sellers:
                notified_sellers.add(product.seller.user_id)
                notify_user(
                    product.seller.user,
                    category="order",
                    title=f"New Order {order.order_number}",
                    message=f"You received an order for {product.title}.",
                    link="/shopping/seller/orders",
                )

        Shipment.objects.create(order=order, tracking_number=f"DBYTRK{order.id:06d}")
        cart.items.all().delete()
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderActionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk, action_type):
        order = get_object_or_404(Order, pk=pk, user=request.user)
        if action_type == "cancel":
            if order.status not in (Order.Status.PENDING_PAYMENT, Order.Status.CONFIRMED, Order.Status.PACKED):
                raise ValidationError("Order cannot be cancelled after shipment.")
            order.status = Order.Status.CANCELLED
            order.save(update_fields=["status", "updated_at"])
            for item in order.items.all():
                Product.objects.filter(pk=item.product_id).update(stock_quantity=F("stock_quantity") + item.quantity)
        elif action_type == "return":
            if order.status != Order.Status.DELIVERED:
                raise ValidationError("Only delivered orders are eligible for return requests.")
            order.status = Order.Status.RETURN_REQUESTED
            order.notes = f"{order.notes}\nReturn reason: {request.data.get('reason', '')}".strip()
            order.save(update_fields=["status", "notes", "updated_at"])
        else:
            raise ValidationError("Invalid action.")
        return Response(OrderSerializer(order).data)


class SellerOrderListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        seller = SellerProfile.objects.filter(user=request.user).first()
        if not seller:
            return Response({"results": []})
        orders = Order.objects.filter(items__seller=seller).distinct().prefetch_related("items__product__images", "shipment")
        return Response({"results": OrderSerializer(orders, many=True).data})


class SellerUpdateOrderStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        seller = get_object_or_404(SellerProfile, user=request.user)
        order = get_object_or_404(Order, pk=pk, items__seller=seller)
        new_status = request.data.get("status")
        allowed = (Order.Status.CONFIRMED, Order.Status.PACKED, Order.Status.SHIPPED, Order.Status.DELIVERED)
        if new_status not in allowed:
            raise ValidationError("Invalid fulfillment status.")
        order.status = new_status
        order.save(update_fields=["status", "updated_at"])
        order.items.filter(seller=seller).update(fulfillment_status=new_status)
        if hasattr(order, "shipment"):
            ship = order.shipment
            ship.status = new_status
            if new_status == Order.Status.SHIPPED:
                ship.shipped_at = timezone.now()
            elif new_status == Order.Status.DELIVERED:
                ship.delivered_at = timezone.now()
            ship.save()
        notify_user(
            order.user,
            category="order",
            title=f"Order {order.order_number} {new_status.title()}",
            message=f"Your DealBay Shopping order {order.order_number} status is now {new_status}.",
            link="/shopping/account/orders",
        )
        return Response(OrderSerializer(order).data)


class ProductReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductReviewSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return ProductReview.objects.filter(product_id=self.kwargs["product_id"]).select_related("user", "product")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        product = get_object_or_404(Product, pk=self.kwargs["product_id"])
        purchased_order = Order.objects.filter(
            user=request.user,
            items__product=product,
            status__in=[Order.Status.CONFIRMED, Order.Status.PACKED, Order.Status.SHIPPED, Order.Status.DELIVERED],
        ).first()
        if not purchased_order:
            raise PermissionDenied("You can only review products you have purchased.")
        if ProductReview.objects.filter(product=product, user=request.user).exists():
            raise ValidationError("You have already reviewed this product.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(product=product, user=request.user, order=purchased_order)
        agg = product.reviews.aggregate(avg=Avg("rating"))
        product.rating_avg = round(agg["avg"] or 0, 2)
        product.review_count = product.reviews.count()
        product.save(update_fields=["rating_avg", "review_count"])
        return Response(ProductReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class MyShoppingReviewsView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ProductReviewSerializer

    def get_queryset(self):
        return ProductReview.objects.filter(user=self.request.user).select_related("product", "user")
