from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import Role, UserProfile, UserRole
from apps.admin_portal.models import (
    AdminActivityLog,
    AdminModuleAssignment,
    AdminPermission,
    AdminProfile,
    PlatformModule,
    PlatformSetting,
    SubscriptionPlan,
)
from apps.classifieds.models import ClassifiedAd, ClassifiedCategory
from apps.common.models import Report, SupportTicket
from apps.education.models import Course, Enrollment
from apps.jobs.models import Job, JobApplication
from apps.notifications.models import Notification
from apps.payments.models import Payment
from apps.services.models import Service, ServiceBooking
from apps.shopping.models import Order, Product

User = get_user_model()

ADMIN_DEV_PASSWORD = "DealBay@Admin2026"

MODULES = [
    ("shopping", "Shopping Marketplace", "Multi-vendor retail catalog, sellers, orders, payments & reviews.", "/admin/shopping", "shopping_admin", 8.0, 1),
    ("classifieds", "Classifieds Marketplace", "OLX-style buy & sell new/used ads, moderation & spam detection.", "/admin/classifieds", "classifieds_admin", 2.0, 2),
    ("b2b", "B2B Marketplace", "Verified manufacturers, wholesale listings, bulk orders & RFQs.", "/admin/b2b", "b2b_admin", 5.0, 3),
    ("jobs", "Jobs & Recruitment", "Job postings, recruiters, candidate applications & moderation.", "/admin/jobs", "jobs_admin", 4.0, 4),
    ("matrimony", "Matrimony & Matchmaking", "Privacy-first profile verification, membership plans & safety.", "/admin/matrimony", "matrimony_admin", 12.0, 5),
    ("services", "Local Services", "Verified home service professionals, bookings & ratings.", "/admin/services", "services_admin", 10.0, 6),
    ("training", "Digital Skills & Training", "Courses, instructors, student enrollments & certificates.", "/admin/training", "training_admin", 15.0, 7),
]

PERMISSIONS = [
    ("view", "View Records", "Can view module dashboards and listings"),
    ("create", "Create Records", "Can create categories, plans, and listings"),
    ("edit", "Edit Records", "Can modify module content and details"),
    ("approve", "Approve Submissions", "Can approve pending listings and profiles"),
    ("reject", "Reject Submissions", "Can reject or flag listings and profiles"),
    ("delete", "Remove Content", "Can delete listings, reviews, or categories"),
    ("manage_users", "Manage Module Users", "Can verify or suspend module participants"),
    ("manage_categories", "Manage Categories", "Can add or update module categories"),
    ("manage_payments", "Manage Payments", "Can inspect transactions and process refunds"),
    ("manage_reports", "Handle Reports", "Can resolve complaints and reported items"),
    ("export", "Export Reports", "Can download CSV analytics reports"),
]

MODULE_ADMINS = [
    ("shopping", "shopping.admin@dealbay.local", "9100000011", "Priya Nair", "Shopping Operations Lead", "Retail Marketplace"),
    ("classifieds", "classifieds.admin@dealbay.local", "9100000012", "Vikram Reddy", "Classifieds Trust Lead", "Classifieds"),
    ("b2b", "b2b.admin@dealbay.local", "9100000013", "Suresh Menon", "B2B Verification Manager", "Wholesale & B2B"),
    ("jobs", "jobs.admin@dealbay.local", "9100000014", "Anjali Verma", "Recruitment Moderation Lead", "Jobs & Careers"),
    ("matrimony", "matrimony.admin@dealbay.local", "9100000015", "Kavitha Rao", "Privacy & Safety Manager", "Matrimony"),
    ("services", "services.admin@dealbay.local", "9100000016", "Deepak Sharma", "Local Services Ops Lead", "Home Services"),
    ("training", "training.admin@dealbay.local", "9100000017", "Meera Iyer", "Academic Quality Manager", "Skills & Training"),
]


class Command(BaseCommand):
    help = "Seeds DealBay RBAC roles, Super Admin, 7 Module Admins, and real sample records."

    def handle(self, *args, **options):
        now = timezone.now()

        # 1. Permissions
        perm_objs = {}
        for code, name, desc in PERMISSIONS:
            obj, _ = AdminPermission.objects.update_or_create(
                code=code, defaults={"name": name, "description": desc}
            )
            perm_objs[code] = obj

        # 2. Modules
        mod_objs = {}
        for code, name, desc, route, role_code, comm, order in MODULES:
            obj, _ = PlatformModule.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "description": desc,
                    "admin_route": route,
                    "role_code": role_code,
                    "commission_rate": comm,
                    "sort_order": order,
                    "is_active": True,
                },
            )
            mod_objs[code] = obj

        # 3. Roles (8 RBAC admin roles)
        sa_role, _ = Role.objects.update_or_create(
            code="super_admin",
            defaults={"name": "Super Admin", "description": "Full platform-wide administrative control"},
        )
        role_objs = {"super_admin": sa_role}
        for code, name, *_rest, role_code, _c, _o in MODULES:
            r, _ = Role.objects.update_or_create(
                code=role_code,
                defaults={"name": f"{name} Admin", "description": f"Dedicated administrator for {name}"},
            )
            role_objs[role_code] = r

        # 4. Super Admin Account
        sa_user, created = User.objects.get_or_create(
            email="superadmin@dealbay.local",
            defaults={
                "mobile": "9100000001",
                "full_name": "Arvind Kulkarni",
                "is_staff": True,
                "is_superuser": True,
                "email_verified": True,
                "mobile_verified": True,
                "is_verified": True,
            },
        )
        if created:
            sa_user.set_password(ADMIN_DEV_PASSWORD)
            sa_user.save()
        UserProfile.objects.get_or_create(user=sa_user, defaults={"city": "Hyderabad", "state": "Telangana"})
        UserRole.objects.update_or_create(
            user=sa_user, role=sa_role, defaults={"status": UserRole.Status.APPROVED, "approved_at": now}
        )
        AdminProfile.objects.update_or_create(
            user=sa_user,
            defaults={
                "admin_code": "SA-0001",
                "title": "Chief Platform Super Admin",
                "department": "Executive Operations",
                "is_super_admin": True,
                "is_active": True,
            },
        )

        # Also promote existing admin@dealbay.local to Super Admin if present
        existing_admin = User.objects.filter(email="admin@dealbay.local").first()
        if existing_admin:
            UserRole.objects.update_or_create(
                user=existing_admin, role=sa_role, defaults={"status": UserRole.Status.APPROVED, "approved_at": now}
            )
            AdminProfile.objects.get_or_create(
                user=existing_admin,
                defaults={
                    "admin_code": "SA-0002",
                    "title": "Platform Super Admin",
                    "department": "Executive Operations",
                    "is_super_admin": True,
                    "is_active": True,
                },
            )

        # 5. Seven Module Admin Accounts
        all_perms = list(perm_objs.values())
        for mod_code, email, mobile, full_name, title, dept in MODULE_ADMINS:
            u, was_created = User.objects.get_or_create(
                email=email,
                defaults={
                    "mobile": mobile,
                    "full_name": full_name,
                    "is_staff": True,
                    "email_verified": True,
                    "mobile_verified": True,
                    "is_verified": True,
                },
            )
            if was_created:
                u.set_password(ADMIN_DEV_PASSWORD)
                u.save()
            UserProfile.objects.get_or_create(user=u, defaults={"city": "Bengaluru", "state": "Karnataka"})
            mod = mod_objs[mod_code]
            UserRole.objects.update_or_create(
                user=u,
                role=role_objs[mod.role_code],
                defaults={"status": UserRole.Status.APPROVED, "approved_by": sa_user, "approved_at": now},
            )
            ap, _ = AdminProfile.objects.update_or_create(
                user=u,
                defaults={
                    "admin_code": f"AD-{mod_code[:3].upper()}-01",
                    "title": title,
                    "department": dept,
                    "is_super_admin": False,
                    "is_active": True,
                    "created_by": sa_user,
                },
            )
            assign, _ = AdminModuleAssignment.objects.update_or_create(
                admin_profile=ap,
                module=mod,
                defaults={"is_active": True, "assigned_by": sa_user},
            )
            assign.permissions.set(all_perms)

        # 6. Seed real ClassifiedAd records in DB if empty
        if ClassifiedAd.objects.count() == 0:
            cats = {c.slug: c for c in ClassifiedCategory.objects.all()}
            sample_ads = [
                ("mobiles-tablets", "AeroPulse 5G Smartphone (128GB) — Like New", "aeropulse-5g-db-1", "4-month-old 5G smartphone with box and bill.", 14500, "like_new", "Madhapur, Hyderabad", "Hyderabad", "Karthik Reddy", "9848011223", "active", True),
                ("electronics", "IndiBook Pro 14 Laptop (16GB/512GB)", "indibook-pro-db-2", "Mint condition ultrabook ideal for work & coding.", 42000, "like_new", "Indiranagar, Bengaluru", "Bengaluru", "Sneha Kulkarni", "9900123456", "active", True),
                ("cars-bikes", "2022 Commuter Bike 160cc — Single Owner", "commuter-bike-db-3", "18,400 km, regularly serviced, valid insurance.", 78000, "good", "Kothrud, Pune", "Pune", "Rohan Deshmukh", "9822044556", "pending_review", False),
                ("furniture", "Solid Teakwood 5-Seater Sofa Set", "teak-sofa-db-4", "Excellent condition with washable beige cushions.", 24500, "good", "Gachibowli, Hyderabad", "Hyderabad", "Meenakshi Rao", "9849055667", "active", False),
                ("home-appliances", "FrostGuard 260L Double-Door Fridge", "fridge-260l-db-5", "Inverter compressor, clean interior, 2 yrs old.", 15200, "like_new", "Kukatpally, Hyderabad", "Hyderabad", "Srinivas Murthy", "9701234567", "pending_review", False),
                ("real-estate", "2 BHK Ready-to-Move Apartment", "2bhk-flat-db-6", "East-facing flat near Benz Circle with parking.", 4850000, "good", "Benz Circle, Vijayawada", "Vijayawada", "Venkat Estates", "9440111222", "active", True),
                ("property-for-rent", "Semi-Furnished 2 BHK Near Metro", "2bhk-rent-db-7", "Zero brokerage owner listing in Whitefield.", 24000, "like_new", "Whitefield, Bengaluru", "Bengaluru", "Rajesh Nair", "9886033445", "active", False),
                ("books-education", "Python & System Design Book Bundle", "python-books-db-8", "Set of 3 interview prep books in great shape.", 950, "good", "Ameerpet, Hyderabad", "Hyderabad", "Divya Teja", "9000145678", "sold", False),
            ]
            for slug_cat, title, slug, desc, price, cond, loc, city, sname, sphone, st, feat in sample_ads:
                cat = cats.get(slug_cat) or ClassifiedCategory.objects.first()
                if cat:
                    ClassifiedAd.objects.get_or_create(
                        slug=slug,
                        defaults={
                            "owner": sa_user,
                            "category": cat,
                            "title": title,
                            "description": desc,
                            "price": price,
                            "condition": cond,
                            "location": loc,
                            "city": city,
                            "seller_name": sname,
                            "seller_phone": sphone,
                            "seller_verified": True,
                            "images": ["/images/placeholders/shopping.png"],
                            "is_featured": feat,
                            "views_count": 120,
                            "status": st,
                        },
                    )

        # 7. Seed sample Orders, Payments, Enrollments, Bookings, Applications if empty
        customer = User.objects.filter(email="rahul.customer@dealbay.local").first() or sa_user
        if Payment.objects.count() == 0:
            payment_seeds = [
                ("DB-PAY-1001", "shopping", "order", 1, 18999, "paid"),
                ("DB-PAY-1002", "shopping", "order", 2, 3499, "paid"),
                ("DB-PAY-1003", "classifieds", "featured_ad", 1, 499, "paid"),
                ("DB-PAY-1004", "b2b", "subscription", 1, 4999, "paid"),
                ("DB-PAY-1005", "jobs", "featured_job", 1, 2499, "paid"),
                ("DB-PAY-1006", "matrimony", "membership", 1, 1999, "paid"),
                ("DB-PAY-1007", "services", "booking", 1, 799, "paid"),
                ("DB-PAY-1008", "education", "course", 1, 1499, "paid"),
            ]
            for ref, mod, tt, tid, amt, st in payment_seeds:
                Payment.objects.get_or_create(
                    order_reference=ref,
                    defaults={"user": customer, "module": mod, "target_type": tt, "target_id": tid, "amount": amt, "status": st},
                )

        if Order.objects.count() == 0:
            Order.objects.get_or_create(
                order_number="DB-ORD-2026-101",
                defaults={
                    "user": customer,
                    "shipping_address_snapshot": {"city": "Hyderabad", "state": "Telangana"},
                    "subtotal": 18999,
                    "total_amount": 18999,
                    "status": "confirmed",
                    "payment_status": "paid",
                },
            )
            Order.objects.get_or_create(
                order_number="DB-ORD-2026-102",
                defaults={
                    "user": customer,
                    "shipping_address_snapshot": {"city": "Bengaluru", "state": "Karnataka"},
                    "subtotal": 3499,
                    "total_amount": 3499,
                    "status": "shipped",
                    "payment_status": "paid",
                },
            )

        if JobApplication.objects.count() == 0 and Job.objects.exists():
            job = Job.objects.first()
            JobApplication.objects.get_or_create(job=job, applicant=customer)

        if Enrollment.objects.count() == 0 and Course.objects.exists():
            course = Course.objects.first()
            Enrollment.objects.get_or_create(
                student=customer,
                course=course,
                defaults={"payment_status": "paid", "amount_paid": course.price, "progress_percent": 65},
            )

        if ServiceBooking.objects.count() == 0 and Service.objects.exists():
            svc = Service.objects.first()
            ServiceBooking.objects.get_or_create(
                service=svc,
                customer=customer,
                booking_date=timezone.now().date(),
                defaults={
                    "provider": svc.provider,
                    "time_slot": "10:00 AM - 12:00 PM",
                    "service_address": "Madhapur, Hyderabad",
                    "city": "Hyderabad",
                    "quoted_price": svc.base_price,
                    "status": "confirmed",
                },
            )

        # 8. Subscription Plans
        plans = [
            ("Classifieds Featured Boost", "cls_featured", "classifieds", "monthly", 499, 5, ["Top search placement", "Orange Featured badge"]),
            ("Shopping Pro Seller", "shop_pro", "shopping", "monthly", 1499, 200, ["Verified seller badge", "Priority support", "Analytics dashboard"]),
            ("B2B Gold Supplier", "b2b_gold", "b2b", "quarterly", 4999, 150, ["GST Verified badge", "Unlimited RFQs"]),
            ("Matrimony Gold Membership", "mat_gold", "matrimony", "quarterly", 1999, 1, ["Contact unlock", "Priority matching", "Verified badge"]),
            ("Matrimony Platinum", "mat_platinum", "matrimony", "annual", 4999, 1, ["Assisted matchmaking", "Privacy shield", "Unlimited interests"]),
            ("Recruiter Hiring Pack", "jobs_pack", "jobs", "monthly", 2499, 20, ["Featured job slots", "Resume downloads"]),
        ]
        for name, code, mod, cycle, price, max_l, feats in plans:
            SubscriptionPlan.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "module": mod,
                    "billing_cycle": cycle,
                    "price_inr": price,
                    "max_listings": max_l,
                    "features": feats,
                    "is_active": True,
                },
            )

        # 9. Platform Settings
        defaults_settings = [
            ("payment_gateway", "payments", {"provider": "Razorpay", "mode": "test", "currency": "INR", "gst_percent": 18}, "Primary payment gateway configuration"),
            ("global_commission", "commissions", {"default_rate": 8.0, "payout_cycle_days": 7}, "Default marketplace commission & payout schedule"),
            ("notifications_config", "notifications", {"email_alerts": True, "approval_alerts": True, "report_alerts": True}, "Admin notification delivery toggles"),
            ("platform_identity", "general", {"site_name": "DealBay India", "support_email": "support@dealbay.local", "maintenance_mode": False}, "Core platform settings"),
        ]
        for key, cat, val, desc in defaults_settings:
            PlatformSetting.objects.get_or_create(
                key=key, defaults={"category": cat, "value": val, "description": desc, "updated_by": sa_user}
            )

        # 10. Sample Reports & Complaints
        if Report.objects.count() == 0:
            Report.objects.create(
                reporter=customer, module="classifieds", target_type="classified_ad", target_id=1,
                reason="Suspicious pricing", details="Listing price appears unusually low compared to market value.", status="open"
            )
            Report.objects.create(
                reporter=customer, module="shopping", target_type="product", target_id=1,
                reason="Product description mismatch", details="Customer reported variant photo mismatch.", status="open"
            )
            Report.objects.create(
                reporter=customer, module="matrimony", target_type="matrimony_profile", target_id=1,
                reason="Verification check requested", details="Routine privacy & authenticity review.", status="open"
            )

        if SupportTicket.objects.count() == 0:
            SupportTicket.objects.create(
                user=customer, module="shopping", subject="Order invoice download request",
                message="Need GST invoice for my recent order.", priority="medium", status="open"
            )
            SupportTicket.objects.create(
                user=customer, module="services", subject="Reschedule AC technician slot",
                message="Can I shift the visit from 10 AM to 4 PM?", priority="low", status="open"
            )

        # 11. Sample Activity Logs & Admin Notifications
        if AdminActivityLog.objects.count() == 0:
            AdminActivityLog.objects.create(
                admin_user=sa_user, module_code="global", action="system_initialized",
                target_type="platform", description="Initialized DealBay RBAC with 1 Super Admin and 7 Module Admins"
            )
            AdminActivityLog.objects.create(
                admin_user=sa_user, module_code="classifieds", action="classified_seeded",
                target_type="classified_ad", description="Loaded initial OLX-style classified listings for moderation"
            )

        if Notification.objects.filter(user=sa_user).count() == 0:
            Notification.objects.create(
                user=sa_user, category="approval", title="Pending Classifieds Review",
                message="2 newly posted classified ads are awaiting moderation.", link="/admin/classifieds"
            )
            Notification.objects.create(
                user=sa_user, category="report", title="3 Open Moderation Reports",
                message="Review flagged items across Classifieds, Shopping & Matrimony.", link="/super-admin/settings"
            )
            Notification.objects.create(
                user=sa_user, category="payment", title="Payment Received (₹18,999)",
                message="Shopping order DB-PAY-1001 paid via Razorpay test mode.", link="/super-admin/analytics"
            )

        self.stdout.write(self.style.SUCCESS("DealBay Admin Portal seeded successfully!"))
        self.stdout.write(f"Super Admin: superadmin@dealbay.local / {ADMIN_DEV_PASSWORD}")
        self.stdout.write(f"Module Admins ({len(MODULE_ADMINS)}): <module>.admin@dealbay.local / {ADMIN_DEV_PASSWORD}")
