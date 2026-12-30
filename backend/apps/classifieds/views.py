import base64
import json
import re
from datetime import datetime, timedelta
from decimal import Decimal

from django.core.cache import cache
from django.db import connection
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.classifieds.models import ClassifiedAd, ClassifiedCategory, SavedClassifiedAd
from apps.classifieds.serializers import ClassifiedAdSerializer, ClassifiedCategorySerializer


_FT_UNSAFE_CHARS = re.compile(r"[+\-><()~*\"@]+")


def _has_mysql_fulltext_index() -> bool:
    if connection.vendor != "mysql":
        return False
    cache_key = "dealbay:classifieds:mysql_has_ft"
    cached = cache.get(cache_key)
    if cached is not None:
        return bool(cached)
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT COUNT(1)
                FROM INFORMATION_SCHEMA.STATISTICS
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'classified_ads'
                  AND INDEX_NAME = 'ft_cls_title_desc'
                """
            )
            exists = cursor.fetchone()[0] > 0
    except Exception:
        exists = False
    cache.set(cache_key, exists, timeout=300)
    return exists


def _build_fulltext_query(search: str) -> str:
    tokens = [t for t in _FT_UNSAFE_CHARS.sub(" ", search).split() if len(t) >= 3]
    if not tokens:
        return ""
    return " ".join(f"+{t}*" for t in tokens)


def _encode_cursor(payload: dict) -> str:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _decode_cursor(token: str) -> dict | None:
    try:
        padded = token + "=" * (-len(token) % 4)
        return json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
    except Exception:
        return None


def _apply_keyset_cursor(qs, cursor_data: dict, sort: str):
    if sort == "price_asc" and "p" in cursor_data and "id" in cursor_data:
        p = Decimal(str(cursor_data["p"]))
        cid = int(cursor_data["id"])
        return qs.filter(Q(price__gt=p) | Q(price=p, id__lt=cid))
    if sort == "price_desc" and "p" in cursor_data and "id" in cursor_data:
        p = Decimal(str(cursor_data["p"]))
        cid = int(cursor_data["id"])
        return qs.filter(Q(price__lt=p) | Q(price=p, id__lt=cid))
    if sort == "popular" and "v" in cursor_data and "id" in cursor_data:
        v = int(cursor_data["v"])
        cid = int(cursor_data["id"])
        return qs.filter(Q(views_count__lt=v) | Q(views_count=v, id__lt=cid))
    if "f" in cursor_data and "t" in cursor_data and "id" in cursor_data:
        feat = bool(cursor_data["f"])
        ts = datetime.fromisoformat(cursor_data["t"])
        cid = int(cursor_data["id"])
        if feat:
            return qs.filter(
                Q(is_featured=False)
                | Q(is_featured=True, created_at__lt=ts)
                | Q(is_featured=True, created_at=ts, id__lt=cid)
            )
        return qs.filter(
            Q(is_featured=False, created_at__lt=ts)
            | Q(is_featured=False, created_at=ts, id__lt=cid)
        )
    return qs


def _build_next_cursor(ad: ClassifiedAd, sort: str) -> str:
    if sort in ("price_asc", "price_desc"):
        return _encode_cursor({"p": str(ad.price), "id": ad.id})
    if sort == "popular":
        return _encode_cursor({"v": ad.views_count, "id": ad.id})
    return _encode_cursor({"f": 1 if ad.is_featured else 0, "t": ad.created_at.isoformat(), "id": ad.id})


def _fetch_deferred_page(qs, start: int, limit: int) -> list[ClassifiedAd]:
    """
    Two-step deferred join: fetch only matching IDs first so MySQL 8 uses the
    covering composite index without joining users/categories before ORDER BY + LIMIT
    (prevents 'Using temporary; Using filesort' on 100k+ rows), then hydrate by PK.
    """
    page_ids = list(qs.values_list("id", flat=True)[start : start + limit])
    if not page_ids:
        return []
    objs = {
        obj.id: obj
        for obj in ClassifiedAd.objects.select_related("category", "owner").filter(id__in=page_ids)
    }
    return [objs[pid] for pid in page_ids if pid in objs]


class ClassifiedCategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = ClassifiedCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return ClassifiedCategory.objects.filter(is_active=True)

    def list(self, request, *args, **kwargs):
        cache_key = "dealbay:classifieds:categories"
        cached = cache.get(cache_key)
        if cached is not None:
            return Response(cached)
        response = super().list(request, *args, **kwargs)
        cache.set(cache_key, response.data, timeout=600)
        return response


class ClassifiedAdListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get(self, request):
        mine = request.query_params.get("mine") == "1"
        qs = ClassifiedAd.objects.all()

        if mine:
            if not request.user.is_authenticated:
                return Response({"detail": "Authentication required."}, status=status.HTTP_401_UNAUTHORIZED)
            qs = qs.filter(owner=request.user)
            status_filter = (request.query_params.get("status") or "").strip()
            if status_filter and status_filter != "all":
                qs = qs.filter(status=status_filter)
        else:
            qs = qs.filter(status=ClassifiedAd.Status.ACTIVE)

        search = (request.query_params.get("search") or "").strip()
        category = (request.query_params.get("category") or "").strip()
        location = (request.query_params.get("location") or request.query_params.get("city") or "").strip()
        condition = (request.query_params.get("condition") or "").strip()
        min_price = request.query_params.get("min_price")
        max_price = request.query_params.get("max_price")
        sort = (request.query_params.get("sort") or "newest").strip()
        cursor_token = (request.query_params.get("cursor") or "").strip()

        is_filtered = bool(search or (category and category != "all") or location or (condition and condition != "all") or min_price or max_price)

        if search:
            ft_query = _build_fulltext_query(search) if _has_mysql_fulltext_index() else ""
            if ft_query:
                # Uses MySQL FULLTEXT index ft_cls_title_desc (created by migration 0005 on MySQL)
                qs = qs.extra(
                    where=["MATCH(classified_ads.title, classified_ads.description) AGAINST (%s IN BOOLEAN MODE)"],
                    params=[ft_query],
                )
            else:
                # Partial matching fallback across title, description, category, location, city
                qs = qs.filter(
                    Q(title__icontains=search)
                    | Q(description__icontains=search)
                    | Q(category__name__icontains=search)
                    | Q(location__icontains=search)
                    | Q(city__icontains=search)
                )

        if category and category != "all":
            if category.isdigit():
                qs = qs.filter(category_id=int(category))
            else:
                qs = qs.filter(category__slug=category)

        if location:
            # Fast indexed city match when user passes a plain city name (no comma)
            if "," not in location:
                candidates = list({location, location.title(), location.capitalize()})
                qs = qs.filter(city__in=candidates)
            else:
                qs = qs.filter(
                    Q(location__icontains=location) | Q(city__icontains=location) | Q(state__icontains=location)
                )

        if condition and condition != "all":
            qs = qs.filter(condition=condition)
        if min_price:
            try:
                qs = qs.filter(price__gte=float(min_price))
            except ValueError:
                pass
        if max_price:
            try:
                qs = qs.filter(price__lte=float(max_price))
            except ValueError:
                pass

        if sort == "price_asc":
            qs = qs.order_by("price", "-id")
        elif sort == "price_desc":
            qs = qs.order_by("-price", "-id")
        elif sort == "popular":
            qs = qs.order_by("-views_count", "-id")
        else:
            qs = qs.order_by("-is_featured", "-created_at", "-id")

        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 24))))
        except ValueError:
            page_size = 24

        mask_phone = not request.user.is_authenticated and not mine

        # Keyset / cursor pagination mode (eliminates deep OFFSET scans!)
        if cursor_token or request.query_params.get("pagination") == "cursor":
            if cursor_token:
                decoded = _decode_cursor(cursor_token)
                if decoded is None:
                    raise ValidationError("Invalid pagination cursor.")
                qs = _apply_keyset_cursor(qs, decoded, sort)

            rows = _fetch_deferred_page(qs, 0, page_size + 1)
            has_more = len(rows) > page_size
            page_rows = rows[:page_size]
            next_cursor = _build_next_cursor(page_rows[-1], sort) if (has_more and page_rows) else None

            serializer = ClassifiedAdSerializer(page_rows, many=True, context={"mask_phone": mask_phone})
            return Response(
                {
                    "results": serializer.data,
                    "count": None if cursor_token else len(page_rows),
                    "page_size": page_size,
                    "has_more": has_more,
                    "next_cursor": next_cursor,
                }
            )

        # Backward-compatible page-number pagination (with cached unfiltered total count)
        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except ValueError:
            page = 1

        if not mine and not is_filtered:
            count_key = "dealbay:classifieds:active_count"
            total = cache.get(count_key)
            if total is None:
                total = qs.count()
                cache.set(count_key, total, timeout=30)
        else:
            total = qs.count()

        total_pages = max(1, (total + page_size - 1) // page_size)
        start = (page - 1) * page_size
        page_rows = _fetch_deferred_page(qs, start, page_size)
        next_cursor = _build_next_cursor(page_rows[-1], sort) if (page < total_pages and page_rows) else None

        serializer = ClassifiedAdSerializer(page_rows, many=True, context={"mask_phone": mask_phone})
        return Response(
            {
                "results": serializer.data,
                "count": total,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "has_more": page < total_pages,
                "next_cursor": next_cursor,
            }
        )

    def post(self, request):
        serializer = ClassifiedAdSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ad = serializer.save(
            owner=request.user,
            seller_verified=bool(getattr(request.user, "is_verified", False)),
            seller_name=serializer.validated_data.get("seller_name") or request.user.full_name,
            expires_at=timezone.now() + timedelta(days=30),
        )
        cache.delete("dealbay:classifieds:active_count")
        try:
            from apps.admin_portal.services import notify_admins

            notify_admins(
                title=f"New Classified Ad: {ad.title}",
                message=f"Posted by {ad.seller_name} in {ad.city} ({ad.category.name}).",
                category="approval",
                link="/admin/classifieds",
                module_code="classifieds",
            )
        except Exception:
            pass
        return Response(ClassifiedAdSerializer(ad).data, status=status.HTTP_201_CREATED)


class ClassifiedAdDetailView(APIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def _get_ad(self, key: str) -> ClassifiedAd:
        qs = ClassifiedAd.objects.select_related("category", "owner")
        if str(key).isdigit():
            return get_object_or_404(qs, pk=int(key))
        return get_object_or_404(qs, slug=key)

    def _can_manage(self, user, ad: ClassifiedAd) -> bool:
        if not user or not user.is_authenticated:
            return False
        if ad.owner_id == user.id or user.is_superuser:
            return True
        try:
            from apps.admin_portal.permissions import has_module_access

            return has_module_access(user, "classifieds")
        except Exception:
            return False

    def get(self, request, key):
        ad = self._get_ad(key)
        if ad.status != ClassifiedAd.Status.ACTIVE and not self._can_manage(request.user, ad):
            return Response({"detail": "This classified listing is not publicly available."}, status=status.HTTP_404_NOT_FOUND)
        ClassifiedAd.objects.filter(pk=ad.pk).update(views_count=F("views_count") + 1)
        ad.refresh_from_db()
        related = ClassifiedAd.objects.select_related("category", "owner").filter(
            status=ClassifiedAd.Status.ACTIVE, category=ad.category
        ).exclude(pk=ad.pk)[:4]
        # Mask raw phone for unauthenticated callers to prevent ID-enumeration scraping
        mask_phone = not request.user.is_authenticated
        data = ClassifiedAdSerializer(ad, context={"mask_phone": mask_phone}).data
        data["related_ads"] = ClassifiedAdSerializer(related, many=True, context={"mask_phone": mask_phone}).data
        return Response(data)

    def patch(self, request, key):
        ad = self._get_ad(key)
        if not self._can_manage(request.user, ad):
            return Response({"detail": "Not authorized to edit this ad."}, status=status.HTTP_403_FORBIDDEN)
        serializer = ClassifiedAdSerializer(ad, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(ClassifiedAdSerializer(updated).data)

    def delete(self, request, key):
        ad = self._get_ad(key)
        if not self._can_manage(request.user, ad):
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        ad.delete()
        cache.delete("dealbay:classifieds:active_count")
        return Response(status=status.HTTP_204_NO_CONTENT)


class ClassifiedAdMarkSoldView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, key):
        qs = ClassifiedAd.objects.select_related("category", "owner")
        ad = get_object_or_404(qs, pk=int(key)) if str(key).isdigit() else get_object_or_404(qs, slug=key)
        if ad.owner_id != request.user.id and not request.user.is_superuser:
            return Response({"detail": "Only the ad owner can mark it sold."}, status=status.HTTP_403_FORBIDDEN)
        ad.status = ClassifiedAd.Status.SOLD
        ad.save(update_fields=["status", "updated_at"])
        cache.delete("dealbay:classifieds:active_count")
        return Response(ClassifiedAdSerializer(ad).data)


class ClassifiedAdContactView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def post(self, request, key):
        qs = ClassifiedAd.objects.select_related("owner")
        ad = get_object_or_404(qs, pk=int(key)) if str(key).isdigit() else get_object_or_404(qs, slug=key)
        message_text = (request.data.get("message") or "").strip()
        if not message_text:
            return Response({"detail": "Please enter a message for the seller."}, status=status.HTTP_400_BAD_REQUEST)
        if request.user.is_authenticated and ad.owner and ad.owner_id != request.user.id:
            from apps.messaging.models import Conversation, ConversationMember, Message

            conv = Conversation.objects.create(
                module="classifieds",
                context_type="classified_ad",
                context_id=ad.id,
                title=f"Classified Enquiry: {ad.title}"[:200],
            )
            ConversationMember.objects.create(conversation=conv, user=request.user)
            ConversationMember.objects.create(conversation=conv, user=ad.owner)
            Message.objects.create(conversation=conv, sender=request.user, body=message_text)
        return Response(
            {
                "detail": "Message sent to seller successfully!",
                "seller_phone": ad.seller_phone,
            }
        )


class SavedClassifiedToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        ids = list(SavedClassifiedAd.objects.filter(user=request.user).values_list("ad_id", flat=True))
        return Response({"saved_ids": ids})

    def post(self, request):
        ad_id = request.data.get("ad_id")
        if ad_id is None or not str(ad_id).isdigit():
            raise ValidationError("A valid numeric ad_id is required.")
        ad = get_object_or_404(ClassifiedAd, pk=int(ad_id))
        existing = SavedClassifiedAd.objects.filter(user=request.user, ad=ad).first()
        if existing:
            existing.delete()
            saved = False
        else:
            SavedClassifiedAd.objects.create(user=request.user, ad=ad)
            saved = True
        ids = list(SavedClassifiedAd.objects.filter(user=request.user).values_list("ad_id", flat=True))
        return Response({"saved": saved, "saved_ids": ids})
