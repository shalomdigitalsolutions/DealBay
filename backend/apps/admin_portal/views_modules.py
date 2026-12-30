from django.contrib.auth import get_user_model
from django.db.models import Avg, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.admin_portal.models import SubscriptionPlan
from apps.admin_portal.permissions import HasModuleAccess, has_module_access
from apps.admin_portal.services import log_admin_activity
from apps.b2b.models import B2BEnquiry, B2BListing, BusinessProfile
from apps.classifieds.models import ClassifiedAd, ClassifiedCategory
from apps.common.models import ApprovalStatus, Report, SupportTicket
from apps.education.models import Course, Enrollment, InstructorProfile
from apps.jobs.models import EmployerProfile, Job, JobApplication, JobCategory
from apps.matrimony.models import MatrimonyProfile
from apps.payments.models import Payment, Refund
from apps.services.models import Service, ServiceBooking, ServiceCategory, ServiceProvider
from apps.shopping.models import Order, Product, ProductCategory, ProductReview, SellerProfile

User = get_user_model()


def _require_perm(user, module_code: str, perm: str):
    if not has_module_access(user, module_code, required_perm=perm):
        raise PermissionDenied(f"You lack the '{perm}' permission for the {module_code} module.")


def _mask_phone(phone: str) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if len(digits) >= 4:
        return f"{digits[:2]}••••••{digits[-2:]}"
    return "••••••••••"


def _apply_status(obj, action: str, note: str = ""):
    if action == "approve":
        obj.status = ApprovalStatus.PUBLISHED if hasattr(ApprovalStatus, "PUBLISHED") else "approved"
        if hasattr(obj, "is_verified"):
            obj.is_verified = True
        if hasattr(obj, "rejection_reason"):
            obj.rejection_reason = ""
        if hasattr(obj, "published_at") and not obj.published_at:
            obj.published_at = timezone.now()
    elif action == "reject":
        obj.status = ApprovalStatus.REJECTED
        if hasattr(obj, "rejection_reason"):
            obj.rejection_reason = note or "Rejected by module administrator"
    elif action == "verify":
        if hasattr(obj, "is_verified"):
            obj.is_verified = True
        if hasattr(obj, "status") and obj.status == ApprovalStatus.PENDING_REVIEW:
            obj.status = ApprovalStatus.APPROVED
    elif action == "suspend" or action == "pause":
        if hasattr(obj, "status"):
            obj.status = ApprovalStatus.PAUSED
        if hasattr(obj, "is_active"):
            obj.is_active = False
    obj.save()


def _module_reports(module_code: str):
    return [
        {
            "id": r.id,
            "reporter": r.reporter.full_name,
            "target_type": r.target_type,
            "target_id": r.target_id,
            "reason": r.reason,
            "details": r.details,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in Report.objects.filter(module__in=[module_code, "education" if module_code == "training" else module_code]).select_related("reporter")[:50]
    ]


# ==================== 1. SHOPPING MARKETPLACE ADMIN ====================
class ShoppingAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "shopping"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()

        revenue = Payment.objects.filter(module="shopping", status=Payment.Status.PAID).aggregate(t=Sum("amount"))["t"] or 0
        stats = {
            "total_products": Product.objects.count(),
            "pending_products": Product.objects.filter(status__in=[ApprovalStatus.PENDING_REVIEW, ApprovalStatus.UNDER_REVIEW]).count(),
            "published_products": Product.objects.filter(status__in=[ApprovalStatus.APPROVED, ApprovalStatus.PUBLISHED]).count(),
            "total_sellers": SellerProfile.objects.count(),
            "total_orders": Order.objects.count(),
            "total_reviews": ProductReview.objects.count(),
            "revenue_inr": str(revenue),
            "open_reports": Report.objects.filter(module="shopping", status=Report.Status.OPEN).count(),
        }

        if tab == "products":
            qs = Product.objects.select_related("seller", "category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(brand__icontains=search) | Q(seller__store_name__icontains=search))
            rows = [
                {
                    "id": p.id,
                    "title": p.title,
                    "subtitle": f"{p.category.name} • {p.seller.store_name}",
                    "price": str(p.price),
                    "meta": f"Stock: {p.stock_quantity} • {p.city}",
                    "status": p.status,
                    "created_at": p.created_at.isoformat(),
                }
                for p in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "sellers":
            qs = SellerProfile.objects.select_related("user").all()
            if search:
                qs = qs.filter(Q(store_name__icontains=search) | Q(city__icontains=search) | Q(user__email__icontains=search))
            rows = [
                {
                    "id": s.id,
                    "title": s.store_name,
                    "subtitle": f"{s.user.full_name} ({s.user.email})",
                    "meta": f"{s.city}, {s.state} • Verified: {'Yes' if s.is_verified else 'No'}",
                    "status": s.status,
                    "is_verified": s.is_verified,
                    "created_at": s.created_at.isoformat(),
                }
                for s in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "categories":
            rows = [
                {"id": c.id, "title": c.name, "subtitle": c.slug, "meta": f"Order: {c.sort_order}", "status": "active" if c.is_active else "paused"}
                for c in ProductCategory.objects.all()
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "orders":
            rows = [
                {
                    "id": o.id,
                    "title": o.order_number,
                    "subtitle": o.user.full_name,
                    "price": str(o.total_amount),
                    "meta": f"Payment: {o.payment_status}",
                    "status": o.status,
                    "created_at": o.created_at.isoformat(),
                }
                for o in Order.objects.select_related("user").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "reviews":
            rows = [
                {
                    "id": r.id,
                    "title": r.title or f"{r.rating}★ Review",
                    "subtitle": f"{r.user.full_name} on {r.product.title}",
                    "meta": r.comment[:100],
                    "status": "published",
                    "created_at": r.created_at.isoformat(),
                }
                for r in ProductReview.objects.select_related("user", "product").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("shopping")})

        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "product")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")

        if entity == "product":
            obj = get_object_or_404(Product, pk=pk)
            if action == "delete":
                _require_perm(request.user, "shopping", "delete")
                title = obj.title
                obj.delete()
                log_admin_activity(request.user, "product_deleted", "shopping", "product", pk, f"Removed product: {title}", request=request)
                return Response({"detail": f"Product '{title}' removed."})
            _require_perm(request.user, "shopping", "reject" if action == "reject" else "approve")
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"product_{action}", "shopping", "product", obj.id, f"{action.title()} product: {obj.title}", request=request)
            return Response({"detail": f"Product {action} completed."})

        if entity == "seller":
            _require_perm(request.user, "shopping", "manage_users")
            obj = get_object_or_404(SellerProfile, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"seller_{action}", "shopping", "seller", obj.id, f"{action.title()} seller: {obj.store_name}", request=request)
            return Response({"detail": f"Seller {action} completed."})

        if entity == "category" and action == "create":
            _require_perm(request.user, "shopping", "manage_categories")
            name = str(request.data.get("name") or "").strip()
            if not name:
                raise ValidationError("Category name is required.")
            slug = name.lower().replace(" ", "-").replace("&", "and")
            cat = ProductCategory.objects.create(name=name, slug=slug)
            log_admin_activity(request.user, "category_created", "shopping", "category", cat.id, f"Added shopping category: {name}", request=request)
            return Response({"detail": f"Category '{name}' created."})

        if entity == "order" and action in ("confirmed", "shipped", "delivered", "cancelled", "refunded"):
            _require_perm(request.user, "shopping", "manage_payments")
            o = get_object_or_404(Order, pk=pk)
            o.status = action
            if action == "refunded":
                o.payment_status = "refunded"
            o.save()
            log_admin_activity(request.user, f"order_{action}", "shopping", "order", o.id, f"Order {o.order_number} marked {action}", request=request)
            return Response({"detail": f"Order marked {action}."})

        if entity == "review" and action == "delete":
            _require_perm(request.user, "shopping", "delete")
            rev = get_object_or_404(ProductReview, pk=pk)
            rev.delete()
            log_admin_activity(request.user, "review_deleted", "shopping", "review", pk, f"Removed review #{pk}", request=request)
            return Response({"detail": "Review removed."})

        if entity == "report" and action == "resolve":
            _require_perm(request.user, "shopping", "manage_reports")
            r = get_object_or_404(Report, pk=pk, module="shopping")
            r.status = Report.Status.ACTION_TAKEN
            r.resolution_note = note or "Resolved by Shopping Admin"
            r.resolved_by = request.user
            r.save()
            log_admin_activity(request.user, "report_resolved", "shopping", "report", r.id, f"Resolved shopping report #{r.id}", request=request)
            return Response({"detail": "Report resolved."})

        raise ValidationError("Unsupported shopping admin action.")


# ==================== 2. CLASSIFIEDS MARKETPLACE ADMIN ====================
class ClassifiedsAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "classifieds"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()

        stats = {
            "total_ads": ClassifiedAd.objects.count(),
            "active_ads": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.ACTIVE).count(),
            "pending_ads": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.PENDING_REVIEW).count(),
            "rejected_ads": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.REJECTED).count(),
            "expired_ads": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.EXPIRED).count(),
            "sold_ads": ClassifiedAd.objects.filter(status=ClassifiedAd.Status.SOLD).count(),
            "total_categories": ClassifiedCategory.objects.count(),
            "total_sellers": ClassifiedAd.objects.values("seller_phone").distinct().count(),
            "open_reports": Report.objects.filter(module="classifieds", status=Report.Status.OPEN).count(),
        }

        if tab == "ads":
            qs = ClassifiedAd.objects.select_related("category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(location__icontains=search) | Q(seller_name__icontains=search))
            rows = [
                {
                    "id": a.id,
                    "title": a.title,
                    "subtitle": f"{a.category.name} • {a.seller_name} ({a.location})",
                    "price": str(a.price),
                    "meta": f"Condition: {a.condition} • Views: {a.views_count}",
                    "status": a.status,
                    "created_at": a.created_at.isoformat(),
                }
                for a in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "categories":
            rows = [
                {
                    "id": c.id,
                    "title": c.name,
                    "subtitle": c.slug,
                    "meta": f"{ClassifiedAd.objects.filter(category=c).count()} ads",
                    "status": "active" if c.is_active else "paused",
                }
                for c in ClassifiedCategory.objects.all()
            ]
            return Response({"stats": stats, "rows": rows})

        if tab == "sellers":
            seen = {}
            for a in ClassifiedAd.objects.all().order_by("-created_at"):
                if a.seller_phone not in seen:
                    seen[a.seller_phone] = {
                        "id": a.id,
                        "title": a.seller_name,
                        "subtitle": f"{a.city} • +91 {a.seller_phone}",
                        "meta": f"{ClassifiedAd.objects.filter(seller_phone=a.seller_phone).count()} ads posted",
                        "status": "verified" if a.seller_verified else "active",
                    }
            return Response({"stats": stats, "rows": list(seen.values())})

        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("classifieds")})

        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "ad")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")

        if entity == "ad":
            ad = get_object_or_404(ClassifiedAd, pk=pk)
            if action == "approve":
                _require_perm(request.user, "classifieds", "approve")
                ad.status = ClassifiedAd.Status.ACTIVE
                ad.rejection_reason = ""
                ad.save(update_fields=["status", "rejection_reason", "updated_at"])
            elif action == "reject":
                _require_perm(request.user, "classifieds", "reject")
                ad.status = ClassifiedAd.Status.REJECTED
                ad.rejection_reason = note or "Rejected by Classifieds Admin"
                ad.save(update_fields=["status", "rejection_reason", "updated_at"])
            elif action == "spam":
                _require_perm(request.user, "classifieds", "reject")
                ad.status = ClassifiedAd.Status.PENDING_REVIEW
                ad.rejection_reason = note or "Flagged as suspicious/spam"
                ad.save(update_fields=["status", "rejection_reason", "updated_at"])
            elif action == "expire":
                _require_perm(request.user, "classifieds", "edit")
                ad.status = ClassifiedAd.Status.EXPIRED
                ad.save(update_fields=["status", "updated_at"])
            elif action == "sold":
                _require_perm(request.user, "classifieds", "edit")
                ad.status = ClassifiedAd.Status.SOLD
                ad.save(update_fields=["status", "updated_at"])
            elif action == "delete":
                _require_perm(request.user, "classifieds", "delete")
                title = ad.title
                ad.delete()
                log_admin_activity(request.user, "classified_deleted", "classifieds", "classified_ad", pk, f"Deleted classified: {title}", request=request)
                return Response({"detail": f"Classified '{title}' deleted."})
            else:
                raise ValidationError(f"Unsupported ad action: {action}")
            log_admin_activity(request.user, f"classified_{action}", "classifieds", "classified_ad", ad.id, f"{action.title()} ad: {ad.title} {note}".strip(), request=request)
            return Response({"detail": f"Classified ad updated ({action})."})

        if entity == "category" and action == "create":
            _require_perm(request.user, "classifieds", "manage_categories")
            name = str(request.data.get("name") or "").strip()
            if not name:
                raise ValidationError("Category name is required.")
            slug = name.lower().replace(" ", "-").replace("&", "and")
            cat = ClassifiedCategory.objects.create(name=name, slug=slug, icon="package")
            log_admin_activity(request.user, "category_created", "classifieds", "category", cat.id, f"Created classifieds category: {name}", request=request)
            return Response({"detail": f"Category '{name}' created."})

        if entity == "report" and action == "resolve":
            _require_perm(request.user, "classifieds", "manage_reports")
            r = get_object_or_404(Report, pk=pk, module="classifieds")
            r.status = Report.Status.ACTION_TAKEN
            r.resolution_note = note or "Resolved by Classifieds Admin"
            r.resolved_by = request.user
            r.save()
            log_admin_activity(request.user, "report_resolved", "classifieds", "report", r.id, f"Resolved classifieds report #{r.id}", request=request)
            return Response({"detail": "Report resolved."})

        raise ValidationError("Unsupported classifieds admin action.")


# ==================== 3. B2B MARKETPLACE ADMIN ====================
class B2BAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "b2b"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()
        stats = {
            "total_businesses": BusinessProfile.objects.count(),
            "verified_businesses": BusinessProfile.objects.filter(is_verified=True).count(),
            "pending_businesses": BusinessProfile.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_products": B2BListing.objects.count(),
            "total_enquiries": B2BEnquiry.objects.count(),
            "open_reports": Report.objects.filter(module="b2b", status=Report.Status.OPEN).count(),
        }
        if tab == "businesses":
            qs = BusinessProfile.objects.select_related("user").all()
            if search:
                qs = qs.filter(Q(company_name__icontains=search) | Q(city__icontains=search) | Q(industry__icontains=search))
            rows = [
                {
                    "id": b.id,
                    "title": b.company_name,
                    "subtitle": f"{b.business_type} • {b.industry} ({b.city})",
                    "meta": f"GST: {b.gst_number or 'Pending'} • Verified: {'Yes' if b.is_verified else 'No'}",
                    "status": b.status,
                    "is_verified": b.is_verified,
                    "created_at": b.created_at.isoformat(),
                }
                for b in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "listings":
            qs = B2BListing.objects.select_related("business", "category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(business__company_name__icontains=search))
            rows = [
                {
                    "id": l.id,
                    "title": l.title,
                    "subtitle": f"{l.business.company_name} • {l.category.name}",
                    "price": f"{l.price_min}–{l.price_max}",
                    "meta": f"MOQ: {l.min_order_quantity} {l.unit_label}",
                    "status": l.status,
                    "created_at": l.created_at.isoformat(),
                }
                for l in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "enquiries":
            rows = [
                {
                    "id": e.id,
                    "title": e.subject or f"Enquiry #{e.id}",
                    "subtitle": f"{e.buyer.full_name} → {e.business.company_name}",
                    "meta": f"Qty: {e.quantity}",
                    "status": e.status,
                    "created_at": e.created_at.isoformat(),
                }
                for e in B2BEnquiry.objects.select_related("buyer", "business").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("b2b")})
        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "business")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")
        if entity == "business":
            _require_perm(request.user, "b2b", "reject" if action == "reject" else "approve")
            obj = get_object_or_404(BusinessProfile, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"b2b_business_{action}", "b2b", "business", obj.id, f"{action.title()} business: {obj.company_name}", request=request)
            return Response({"detail": f"Business {action} completed."})
        if entity == "listing":
            obj = get_object_or_404(B2BListing, pk=pk)
            if action == "delete":
                _require_perm(request.user, "b2b", "delete")
                t = obj.title
                obj.delete()
                log_admin_activity(request.user, "b2b_listing_deleted", "b2b", "b2b_listing", pk, f"Deleted B2B listing: {t}", request=request)
                return Response({"detail": "Listing deleted."})
            _require_perm(request.user, "b2b", "reject" if action == "reject" else "approve")
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"b2b_listing_{action}", "b2b", "b2b_listing", obj.id, f"{action.title()} B2B listing: {obj.title}", request=request)
            return Response({"detail": f"Listing {action} completed."})
        raise ValidationError("Unsupported B2B admin action.")


# ==================== 4. JOBS & RECRUITMENT ADMIN ====================
class JobsAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "jobs"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()
        stats = {
            "total_jobs": Job.objects.count(),
            "pending_jobs": Job.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_companies": EmployerProfile.objects.count(),
            "total_applications": JobApplication.objects.count(),
            "total_categories": JobCategory.objects.count(),
            "open_reports": Report.objects.filter(module="jobs", status=Report.Status.OPEN).count(),
        }
        if tab == "jobs":
            qs = Job.objects.select_related("employer", "category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(employer__company_name__icontains=search) | Q(city__icontains=search))
            rows = [
                {
                    "id": j.id,
                    "title": j.title,
                    "subtitle": f"{j.employer.company_name} • {j.city}",
                    "price": f"{j.salary_min_inr // 100000}–{j.salary_max_inr // 100000} LPA",
                    "meta": f"{j.employment_type} • {j.openings} openings",
                    "status": j.status,
                    "created_at": j.created_at.isoformat(),
                }
                for j in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "companies":
            rows = [
                {
                    "id": e.id,
                    "title": e.company_name,
                    "subtitle": f"{e.industry} • {e.city}",
                    "meta": f"Verified: {'Yes' if e.is_verified else 'No'}",
                    "status": e.status,
                    "is_verified": e.is_verified,
                    "created_at": e.created_at.isoformat(),
                }
                for e in EmployerProfile.objects.all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "applications":
            rows = [
                {
                    "id": a.id,
                    "title": a.applicant.full_name,
                    "subtitle": f"Applied for {a.job.title}",
                    "meta": a.applicant.email,
                    "status": a.status,
                    "created_at": a.created_at.isoformat(),
                }
                for a in JobApplication.objects.select_related("applicant", "job").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "categories":
            rows = [
                {"id": c.id, "title": c.name, "subtitle": c.slug, "meta": f"{Job.objects.filter(category=c).count()} jobs", "status": "active" if c.is_active else "paused"}
                for c in JobCategory.objects.all()
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("jobs")})
        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "job")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")
        if entity == "job":
            obj = get_object_or_404(Job, pk=pk)
            if action == "delete":
                _require_perm(request.user, "jobs", "delete")
                t = obj.title
                obj.delete()
                log_admin_activity(request.user, "job_deleted", "jobs", "job", pk, f"Deleted job: {t}", request=request)
                return Response({"detail": "Job deleted."})
            _require_perm(request.user, "jobs", "reject" if action == "reject" else "approve")
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"job_{action}", "jobs", "job", obj.id, f"{action.title()} job: {obj.title}", request=request)
            return Response({"detail": f"Job {action} completed."})
        if entity == "company":
            _require_perm(request.user, "jobs", "manage_users")
            obj = get_object_or_404(EmployerProfile, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"company_{action}", "jobs", "employer", obj.id, f"{action.title()} company: {obj.company_name}", request=request)
            return Response({"detail": f"Company {action} completed."})
        if entity == "category" and action == "create":
            _require_perm(request.user, "jobs", "manage_categories")
            name = str(request.data.get("name") or "").strip()
            cat = JobCategory.objects.create(name=name, slug=name.lower().replace(" ", "-"))
            log_admin_activity(request.user, "category_created", "jobs", "category", cat.id, f"Created job category: {name}", request=request)
            return Response({"detail": f"Category '{name}' created."})
        raise ValidationError("Unsupported Jobs admin action.")


# ==================== 5. MATRIMONY ADMIN (PRIVACY-SAFE) ====================
class MatrimonyAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "matrimony"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()
        stats = {
            "total_profiles": MatrimonyProfile.objects.count(),
            "verified_profiles": MatrimonyProfile.objects.filter(is_verified=True).count(),
            "pending_profiles": MatrimonyProfile.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "active_plans": SubscriptionPlan.objects.filter(module="matrimony", is_active=True).count(),
            "open_reports": Report.objects.filter(module="matrimony", status=Report.Status.OPEN).count(),
        }
        if tab == "profiles":
            qs = MatrimonyProfile.objects.all()
            if search:
                qs = qs.filter(Q(display_name__icontains=search) | Q(profile_code__icontains=search) | Q(city__icontains=search))
            rows = [
                {
                    "id": p.id,
                    "title": f"{p.display_name} ({p.profile_code})",
                    "subtitle": f"{p.occupation} • {p.city}, {p.state}",
                    "meta": f"Phone: {_mask_phone(p.contact_phone)} (privacy-masked) • Verified: {'Yes' if p.is_verified else 'No'}",
                    "status": p.status,
                    "is_verified": p.is_verified,
                    "created_at": p.created_at.isoformat(),
                }
                for p in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "plans":
            rows = [
                {
                    "id": pl.id,
                    "title": pl.name,
                    "subtitle": f"{pl.billing_cycle} billing",
                    "price": str(pl.price_inr),
                    "meta": ", ".join(pl.features[:3]) if isinstance(pl.features, list) else "",
                    "status": "active" if pl.is_active else "paused",
                }
                for pl in SubscriptionPlan.objects.filter(module="matrimony")
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("matrimony")})
        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "profile")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")
        if entity == "profile":
            _require_perm(request.user, "matrimony", "reject" if action == "reject" else "approve")
            obj = get_object_or_404(MatrimonyProfile, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"matrimony_{action}", "matrimony", "matrimony_profile", obj.id, f"{action.title()} profile {obj.profile_code}", request=request)
            return Response({"detail": f"Profile {action} completed."})
        if entity == "plan" and action == "create":
            _require_perm(request.user, "matrimony", "manage_payments")
            name = str(request.data.get("name") or "").strip()
            pl = SubscriptionPlan.objects.create(
                name=name,
                code=f"mat_{name.lower().replace(' ', '_')}",
                module="matrimony",
                price_inr=request.data.get("price_inr") or 999,
                billing_cycle="quarterly",
                features=["Verified badge", "Priority matches", "Direct contact unlock"],
                is_active=True,
            )
            log_admin_activity(request.user, "plan_created", "matrimony", "subscription", pl.id, f"Created matrimony plan: {name}", request=request)
            return Response({"detail": f"Plan '{name}' created."})
        raise ValidationError("Unsupported Matrimony admin action.")


# ==================== 6. LOCAL SERVICES ADMIN ====================
class ServicesAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "services"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()
        avg_rating = Service.objects.aggregate(a=Avg("rating_avg"))["a"] or 0
        stats = {
            "total_providers": ServiceProvider.objects.count(),
            "verified_providers": ServiceProvider.objects.filter(is_verified=True).count(),
            "total_services": Service.objects.count(),
            "pending_services": Service.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_bookings": ServiceBooking.objects.count(),
            "avg_rating": f"{float(avg_rating):.1f}",
            "open_reports": Report.objects.filter(module="services", status=Report.Status.OPEN).count(),
        }
        if tab == "providers":
            rows = [
                {
                    "id": p.id,
                    "title": p.business_name,
                    "subtitle": f"{p.city}, {p.state}",
                    "meta": f"Verified: {'Yes' if p.is_verified else 'No'} • Experience: {p.experience_years} yrs",
                    "status": p.status,
                    "is_verified": p.is_verified,
                    "created_at": p.created_at.isoformat(),
                }
                for p in ServiceProvider.objects.all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "listings":
            qs = Service.objects.select_related("provider", "category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(city__icontains=search))
            rows = [
                {
                    "id": s.id,
                    "title": s.title,
                    "subtitle": f"{s.provider.business_name} • {s.category.name}",
                    "price": str(s.base_price),
                    "meta": f"Rating: {s.rating_avg}★ • {s.city}",
                    "status": s.status,
                    "created_at": s.created_at.isoformat(),
                }
                for s in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "bookings":
            rows = [
                {
                    "id": b.id,
                    "title": b.service.title,
                    "subtitle": f"{b.customer.full_name} • {b.booking_date}",
                    "meta": f"{b.time_slot} • {b.city}",
                    "status": b.status,
                    "created_at": b.created_at.isoformat(),
                }
                for b in ServiceBooking.objects.select_related("customer", "service").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "categories":
            rows = [
                {"id": c.id, "title": c.name, "subtitle": c.slug, "meta": f"{Service.objects.filter(category=c).count()} services", "status": "active" if c.is_active else "paused"}
                for c in ServiceCategory.objects.all()
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("services")})
        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "service")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")
        if entity == "provider":
            _require_perm(request.user, "services", "manage_users")
            obj = get_object_or_404(ServiceProvider, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"provider_{action}", "services", "service_provider", obj.id, f"{action.title()} provider: {obj.business_name}", request=request)
            return Response({"detail": f"Provider {action} completed."})
        if entity == "service":
            obj = get_object_or_404(Service, pk=pk)
            if action == "delete":
                _require_perm(request.user, "services", "delete")
                t = obj.title
                obj.delete()
                log_admin_activity(request.user, "service_deleted", "services", "service", pk, f"Deleted service: {t}", request=request)
                return Response({"detail": "Service deleted."})
            _require_perm(request.user, "services", "reject" if action == "reject" else "approve")
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"service_{action}", "services", "service", obj.id, f"{action.title()} service: {obj.title}", request=request)
            return Response({"detail": f"Service {action} completed."})
        if entity == "category" and action == "create":
            _require_perm(request.user, "services", "manage_categories")
            name = str(request.data.get("name") or "").strip()
            cat = ServiceCategory.objects.create(name=name, slug=name.lower().replace(" ", "-"))
            log_admin_activity(request.user, "category_created", "services", "category", cat.id, f"Created service category: {name}", request=request)
            return Response({"detail": f"Category '{name}' created."})
        raise ValidationError("Unsupported Services admin action.")


# ==================== 7. DIGITAL SKILLS & TRAINING ADMIN ====================
class TrainingAdminView(APIView):
    permission_classes = [HasModuleAccess]
    module_code = "training"

    def get(self, request):
        tab = request.query_params.get("tab", "overview")
        search = (request.query_params.get("search") or "").strip()
        stats = {
            "total_courses": Course.objects.count(),
            "pending_courses": Course.objects.filter(status=ApprovalStatus.PENDING_REVIEW).count(),
            "total_instructors": InstructorProfile.objects.count(),
            "total_enrollments": Enrollment.objects.count(),
            "completed_enrollments": Enrollment.objects.filter(progress_percent__gte=100).count(),
            "open_reports": Report.objects.filter(module="education", status=Report.Status.OPEN).count(),
        }
        if tab == "courses":
            qs = Course.objects.select_related("instructor", "category").all()
            if search:
                qs = qs.filter(Q(title__icontains=search) | Q(instructor__display_name__icontains=search))
            rows = [
                {
                    "id": c.id,
                    "title": c.title,
                    "subtitle": f"{c.instructor.display_name} • {c.category.name}",
                    "price": str(c.price),
                    "meta": f"{c.level} • {c.duration_hours} hrs • Certificate: {'Yes' if c.has_certificate else 'No'}",
                    "status": c.status,
                    "created_at": c.created_at.isoformat(),
                }
                for c in qs[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "instructors":
            rows = [
                {
                    "id": i.id,
                    "title": i.display_name,
                    "subtitle": i.headline,
                    "meta": f"Verified: {'Yes' if i.is_verified else 'No'}",
                    "status": i.status,
                    "is_verified": i.is_verified,
                    "created_at": i.created_at.isoformat(),
                }
                for i in InstructorProfile.objects.all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "enrollments":
            rows = [
                {
                    "id": e.id,
                    "title": e.student.full_name,
                    "subtitle": e.course.title,
                    "meta": f"Progress: {e.progress_percent}%",
                    "status": "completed" if e.progress_percent >= 100 else "active",
                    "created_at": e.created_at.isoformat(),
                }
                for e in Enrollment.objects.select_related("student", "course").all()[:100]
            ]
            return Response({"stats": stats, "rows": rows})
        if tab == "reports":
            return Response({"stats": stats, "rows": _module_reports("education")})
        return Response({"stats": stats, "rows": []})

    def post(self, request):
        entity = request.data.get("entity", "course")
        action = request.data.get("action")
        pk = request.data.get("id")
        note = str(request.data.get("note") or "")
        if entity == "course":
            obj = get_object_or_404(Course, pk=pk)
            if action == "delete":
                _require_perm(request.user, "training", "delete")
                t = obj.title
                obj.delete()
                log_admin_activity(request.user, "course_deleted", "training", "course", pk, f"Deleted course: {t}", request=request)
                return Response({"detail": "Course deleted."})
            _require_perm(request.user, "training", "reject" if action == "reject" else "approve")
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"course_{action}", "training", "course", obj.id, f"{action.title()} course: {obj.title}", request=request)
            return Response({"detail": f"Course {action} completed."})
        if entity == "instructor":
            _require_perm(request.user, "training", "manage_users")
            obj = get_object_or_404(InstructorProfile, pk=pk)
            _apply_status(obj, action, note)
            log_admin_activity(request.user, f"instructor_{action}", "training", "instructor", obj.id, f"{action.title()} instructor: {obj.display_name}", request=request)
            return Response({"detail": f"Instructor {action} completed."})
        raise ValidationError("Unsupported Training admin action.")
