from decimal import Decimal
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User, UserAddress, UserProfile, UserRole
from apps.accounts.services import ensure_default_roles
from apps.advertisements.models import Advertisement
from apps.b2b.models import B2BCategory, B2BListing, B2BListingImage, BusinessProfile
from apps.common.models import ApprovalStatus
from apps.education.models import (
    Course,
    CourseCategory,
    CourseLesson,
    CourseModule,
    InstructorProfile,
)
from apps.jobs.models import EmployerProfile, Job, JobCategory, JobSeekerProfile
from apps.matrimony.models import MatrimonyPhoto, MatrimonyPreference, MatrimonyProfile
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user
from apps.services.models import ProviderAvailability, Service, ServiceCategory, ServiceProvider
from apps.shopping.models import Product, ProductCategory, ProductImage, SellerProfile


DEMO_PASSWORD = "DealBay@Demo2026"


class Command(BaseCommand):
    help = "Seeds DealBay with realistic fictional Indian demonstration data across all six modules."

    @transaction.atomic
    def handle(self, *args, **options):
        ensure_default_roles()

        # 1. Create Demo Users (one account per role + multi-role demo user)
        admin_user = self._ensure_user(
            "admin@dealbay.local", "9000000001", "Vikramaditya Rao", ["admin"], is_staff=True, is_superuser=True, city="Hyderabad", state="Telangana"
        )
        customer_user = self._ensure_user(
            "rahul.customer@dealbay.local", "9000000002", "Rahul Sharma", ["customer", "job_seeker", "business_buyer"], city="Hyderabad", state="Telangana"
        )
        seller_user = self._ensure_user(
            "seller@dealbay.local", "9000000003", "Meera Nair", ["customer", "seller"], city="Bengaluru", state="Karnataka"
        )
        supplier_user = self._ensure_user(
            "supplier@dealbay.local", "9000000004", "Suresh Agarwal", ["customer", "supplier"], city="Hyderabad", state="Telangana"
        )
        employer_user = self._ensure_user(
            "employer@dealbay.local", "9000000005", "Priya Deshmukh", ["customer", "employer"], city="Hyderabad", state="Telangana"
        )
        provider_user = self._ensure_user(
            "provider@dealbay.local", "9000000006", "Karthik Reddy", ["customer", "service_provider"], city="Secunderabad", state="Telangana"
        )
        instructor_user = self._ensure_user(
            "instructor@dealbay.local", "9000000007", "Dr. Nandini Iyer", ["customer", "instructor"], city="Chennai", state="Tamil Nadu"
        )
        matrimony_f1 = self._ensure_user(
            "ananya.demo@dealbay.local", "9000000008", "Ananya Reddy", ["customer", "matrimony_member"], city="Hyderabad", state="Telangana"
        )
        matrimony_f2 = self._ensure_user(
            "kavya.demo@dealbay.local", "9000000009", "Kavya Sharma", ["customer", "matrimony_member"], city="Bengaluru", state="Karnataka"
        )
        matrimony_m1 = self._ensure_user(
            "arjun.demo@dealbay.local", "9000000010", "Arjun Kumar", ["customer", "matrimony_member"], city="Vijayawada", state="Andhra Pradesh"
        )
        matrimony_m2 = self._ensure_user(
            "rahul.varma.demo@dealbay.local", "9000000011", "Rahul Varma", ["customer", "matrimony_member"], city="Visakhapatnam", state="Andhra Pradesh"
        )

        UserAddress.objects.get_or_create(
            user=customer_user,
            label="Home",
            defaults={
                "full_name": "Rahul Sharma",
                "phone": "9000000002",
                "address_line1": "Plot 42, Jubilee Enclave, Madhapur",
                "city": "Hyderabad",
                "state": "Telangana",
                "pincode": "500081",
                "is_default": True,
            },
        )

        # 2. Shopping Module
        call_command("seed_shopping")
        shop_cats = {}
        for name, slug, icon in [
            ("Electronics", "electronics", "Smartphone"),
            ("Fashion & Handloom", "fashion-handloom", "Shirt"),
            ("Home & Kitchen", "home-kitchen", "Utensils"),
            ("Furniture", "furniture", "Armchair"),
            ("Organic Groceries", "organic-groceries", "Leaf"),
        ]:
            cat, _ = ProductCategory.objects.get_or_create(slug=slug, defaults={"name": name, "icon": icon})
            shop_cats[slug] = cat

        seller_profile, _ = SellerProfile.objects.get_or_create(
            user=seller_user,
            defaults={
                "store_name": "Deccan Smart Retail",
                "slug": "deccan-smart-retail",
                "gst_number": "36AABCU9603R1ZM",
                "description": "Curated Indian electronics, handloom textiles, and home essentials.",
                "city": "Bengaluru",
                "state": "Karnataka",
                "status": ApprovalStatus.PUBLISHED,
                "is_verified": True,
            },
        )

        demo_products = [
            ("AeroPulse 5G Smartphone (128GB, Midnight Blue)", "aeropulse-5g-128gb", "AeroPulse", "electronics", "12999.00", "16999.00", 35, "Bengaluru", "Karnataka", "/images/shopping/smartphone.png", ApprovalStatus.PUBLISHED),
            ("SoundCraft Studio Wireless ANC Headphones", "soundcraft-anc-headphones", "SoundCraft", "electronics", "2499.00", "3999.00", 50, "Hyderabad", "Telangana", "/images/shopping/headphones.png", ApprovalStatus.PUBLISHED),
            ("IndiBook Pro 14\" Ultrabook Laptop (16GB RAM)", "indibook-pro-14-laptop", "IndiBook", "electronics", "46999.00", "54999.00", 14, "Bengaluru", "Karnataka", "/images/shopping/laptop.png", ApprovalStatus.PUBLISHED),
            ("Pochampally Ikat Pure Cotton-Silk Saree", "pochampally-ikat-saree", "Telangana Looms", "fashion-handloom", "2899.00", "3999.00", 24, "Hyderabad", "Telangana", "/images/shopping/saree.png", ApprovalStatus.PUBLISHED),
            ("Deccan Linen Men's Tailored Formal Shirt", "deccan-linen-shirt", "Deccan Stitch", "fashion-handloom", "999.00", "1499.00", 60, "Pune", "Maharashtra", "/images/shopping/shirt.png", ApprovalStatus.PUBLISHED),
            ("KitchenMate 750W Mixer Grinder & Kettle Combo", "kitchenmate-750w-combo", "KitchenMate", "home-kitchen", "3499.00", "4999.00", 22, "Chennai", "Tamil Nadu", "/images/shopping/kitchen.png", ApprovalStatus.PUBLISHED),
            ("Nilgiri Organic Cold-Pressed Spice & Honey Box", "nilgiri-organic-box", "Nilgiri Harvest", "organic-groceries", "749.00", "999.00", 80, "Kochi", "Kerala", "/images/modules/shopping.png", ApprovalStatus.PUBLISHED),
            ("Pending Demo Smartwatch (Awaiting Approval)", "pending-demo-smartwatch", "VayuTech", "electronics", "1999.00", "2999.00", 20, "Hyderabad", "Telangana", "/images/shopping/smartphone.png", ApprovalStatus.PENDING_REVIEW),
        ]
        for title, slug, brand, cat_slug, price, mrp, stock, city, state, img_url, st in demo_products:
            prod, created = Product.objects.get_or_create(
                slug=slug,
                defaults={
                    "seller": seller_profile,
                    "category": shop_cats[cat_slug],
                    "title": title,
                    "brand": brand,
                    "description": f"{title} — Crafted for Indian households with warranty and fast pan-India delivery from {city}.",
                    "price": Decimal(price),
                    "mrp": Decimal(mrp),
                    "stock_quantity": stock,
                    "city": city,
                    "state": state,
                    "status": st,
                    "rating_avg": Decimal("4.6"),
                    "review_count": 18,
                    "published_at": timezone.now() if st == ApprovalStatus.PUBLISHED else None,
                },
            )
            if created:
                ProductImage.objects.create(product=prod, image_url=img_url, alt_text=title, is_primary=True)
            upsert_submission(seller_user, "shopping", "product", prod.id, prod.title, st)

        # 3. B2B Module
        b2b_cats = {}
        for name, slug in [
            ("Textiles & Garments", "textiles-garments"),
            ("Food & Agriculture", "food-agriculture"),
            ("Industrial Supplies", "industrial-supplies"),
            ("Packaging Solutions", "packaging-solutions"),
            ("Electronics & Machinery", "electronics-machinery"),
        ]:
            cat, _ = B2BCategory.objects.get_or_create(slug=slug, defaults={"name": name})
            b2b_cats[slug] = cat

        biz_specs = [
            (supplier_user, "Hyderabad Textile Traders", "hyderabad-textile-traders", "wholesaler", "Textiles & Apparel", "Hyderabad", "Telangana", "/images/b2b/textiles.png"),
            (admin_user, "Sri Lakshmi Wholesale Foods", "sri-lakshmi-wholesale-foods", "distributor", "Agriculture & Staples", "Vijayawada", "Andhra Pradesh", "/images/modules/b2b.png"),
            (seller_user, "Deccan Industrial Supplies", "deccan-industrial-supplies", "supplier", "Industrial Hardware", "Secunderabad", "Telangana", "/images/b2b/packaging.png"),
            (provider_user, "South India Packaging Solutions", "south-india-packaging", "manufacturer", "Corrugated & Eco Packaging", "Chennai", "Tamil Nadu", "/images/b2b/packaging.png"),
        ]
        biz_objs = []
        for owner, cname, slug, btype, ind, city, state, logo in biz_specs:
            biz, _ = BusinessProfile.objects.get_or_create(
                slug=slug,
                defaults={
                    "user": owner,
                    "company_name": cname,
                    "business_type": btype,
                    "industry": ind,
                    "gst_number": "36DEMO1234F1Z5",
                    "established_year": 2016,
                    "logo_url": logo,
                    "description": f"{cname} is a GST-verified Indian {btype} serving bulk buyers across South and West India.",
                    "city": city,
                    "state": state,
                    "status": ApprovalStatus.PUBLISHED,
                    "is_verified": True,
                },
            )
            biz_objs.append(biz)

        b2b_listings = [
            (biz_objs[0], "textiles-garments", "Combed Cotton Woven Fabric Rolls (40s Count)", "combed-cotton-fabric-rolls", 100, "Meters", "145.00", "185.00", "Hyderabad", "Telangana", "/images/b2b/textiles.png"),
            (biz_objs[1], "food-agriculture", "Sona Masoori Steam Rice 25kg Bulk Sacks", "sona-masoori-bulk-sacks", 50, "Bags", "1180.00", "1320.00", "Vijayawada", "Andhra Pradesh", "/images/modules/b2b.png"),
            (biz_objs[2], "industrial-supplies", "Heavy-Duty 5-Ply Corrugated E-Commerce Boxes", "corrugated-ecommerce-boxes", 500, "Boxes", "18.00", "32.00", "Chennai", "Tamil Nadu", "/images/b2b/packaging.png"),
        ]
        for biz, cslug, title, slug, moq, unit, pmin, pmax, city, state, img in b2b_listings:
            bl, created = B2BListing.objects.get_or_create(
                slug=slug,
                defaults={
                    "business": biz,
                    "category": b2b_cats[cslug],
                    "title": title,
                    "description": f"Bulk supply from {biz.company_name} with custom branding and GST invoicing.",
                    "min_order_quantity": moq,
                    "unit_label": unit,
                    "price_min": Decimal(pmin),
                    "price_max": Decimal(pmax),
                    "city": city,
                    "state": state,
                    "status": ApprovalStatus.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            if created:
                B2BListingImage.objects.create(listing=bl, image_url=img, is_primary=True)
            upsert_submission(biz.user, "b2b", "b2b_listing", bl.id, bl.title, ApprovalStatus.PUBLISHED)

        # 4. Jobs Module
        job_cats = {}
        for name, slug in [
            ("Software & IT", "software-it"),
            ("Marketing & Growth", "marketing-growth"),
            ("Finance & Accounting", "finance-accounting"),
            ("Sales & Business Dev", "sales-bd"),
            ("Design & Creative", "design-creative"),
        ]:
            cat, _ = JobCategory.objects.get_or_create(slug=slug, defaults={"name": name})
            job_cats[slug] = cat

        emp, _ = EmployerProfile.objects.get_or_create(
            user=employer_user,
            defaults={
                "company_name": "Charminar Cloud Technologies Pvt Ltd",
                "slug": "charminar-cloud-tech",
                "industry": "Information Technology",
                "company_size": "50-200 Employees",
                "logo_url": "/images/modules/jobs.png",
                "description": "Fast-growing Indian SaaS and digital commerce engineering company in HITEC City.",
                "city": "Hyderabad",
                "state": "Telangana",
                "status": ApprovalStatus.PUBLISHED,
                "is_verified": True,
            },
        )
        JobSeekerProfile.objects.get_or_create(
            user=customer_user,
            defaults={
                "headline": "Full Stack Python & React Developer",
                "qualifications": "B.Tech Computer Science",
                "experience_years": 3,
                "skills": "Python, Django, Next.js, TypeScript, MySQL",
                "preferred_locations": "Hyderabad, Bengaluru, Remote",
                "expected_salary_inr": 950000,
                "city": "Hyderabad",
                "state": "Telangana",
            },
        )
        demo_jobs = [
            ("Python Django Backend Developer", "python-django-dev-hyd", "software-it", "B.Tech / MCA", "Python, Django REST, MySQL, Redis", 2, 5, 800000, 1400000, "full_time", "Hyderabad", "Telangana"),
            ("Digital Marketing Executive", "digital-marketing-exec-blr", "marketing-growth", "MBA / BBA", "SEO, Performance Ads, Google Analytics", 1, 3, 450000, 750000, "full_time", "Bengaluru", "Karnataka"),
            ("Senior Chartered Accountant", "senior-accountant-vja", "finance-accounting", "B.Com / CA Inter", "GST Filing, Tally Prime, Financial Audits", 3, 6, 500000, 850000, "full_time", "Vijayawada", "Andhra Pradesh"),
            ("UI/UX Product Designer", "ui-ux-designer-pune", "design-creative", "Any Design Degree", "Figma, Design Systems, User Research", 2, 4, 700000, 1200000, "remote", "Pune", "Maharashtra"),
        ]
        for title, slug, cslug, qual, skills, emin, emax, smin, smax, etype, city, state in demo_jobs:
            job, _ = Job.objects.get_or_create(
                slug=slug,
                defaults={
                    "employer": emp,
                    "category": job_cats[cslug],
                    "title": title,
                    "description": f"Join {emp.company_name} in {city} as a {title}. Competitive Indian CTC, health insurance, and hybrid flexibility.",
                    "qualifications": qual,
                    "skills_required": skills,
                    "experience_min_years": emin,
                    "experience_max_years": emax,
                    "salary_min_inr": smin,
                    "salary_max_inr": smax,
                    "employment_type": etype,
                    "city": city,
                    "state": state,
                    "is_remote": etype == "remote",
                    "status": ApprovalStatus.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            upsert_submission(employer_user, "jobs", "job", job.id, job.title, ApprovalStatus.PUBLISHED)

        # 5. Matrimony Module (Fictional Demo Profiles with Privacy Controls)
        matrimony_specs = [
            (matrimony_f1, "DBM-1001", "Ananya R. (Demo)", "female", 26, 163, "Telugu", "M.Tech Computer Science", "Senior Software Engineer", "14-18 LPA", "Hyderabad", "Telangana", "/images/matrimony/female-1.png", "public"),
            (matrimony_f2, "DBM-1002", "Kavya S. (Demo)", "female", 27, 165, "Kannada", "MBA Finance, IIM", "Product Manager", "18-22 LPA", "Bengaluru", "Karnataka", "/images/matrimony/female-2.png", "members_only"),
            (matrimony_m1, "DBM-1003", "Arjun K. (Demo)", "male", 29, 178, "Telugu", "B.Tech IIT Madras", "Lead Data Scientist", "20-25 LPA", "Vijayawada", "Andhra Pradesh", "/images/matrimony/male-1.png", "public"),
            (matrimony_m2, "DBM-1004", "Rahul V. (Demo)", "male", 28, 175, "Telugu", "MBBS, MD", "Resident Physician", "15-20 LPA", "Visakhapatnam", "Andhra Pradesh", "/images/matrimony/male-2.png", "members_only"),
        ]
        for u, code, dname, gender, age, ht, mt, edu, occ, inc, city, state, photo, pvis in matrimony_specs:
            mp, created = MatrimonyProfile.objects.get_or_create(
                user=u,
                defaults={
                    "profile_code": code,
                    "display_name": dname,
                    "gender": gender,
                    "age": age,
                    "height_cm": ht,
                    "mother_tongue": mt,
                    "education": edu,
                    "occupation": occ,
                    "annual_income_range": inc,
                    "city": city,
                    "state": state,
                    "about_me": f"Fictional demonstration profile. Warm, family-oriented {occ} based in {city} who enjoys travel, classical music, and community volunteering.",
                    "family_details": f"Moderately traditional nuclear family settled in {city}.",
                    "contact_phone": u.mobile,
                    "photo_visibility": pvis,
                    "is_public_preview": True,
                    "is_demo": True,
                    "status": ApprovalStatus.PUBLISHED,
                    "is_verified": True,
                },
            )
            if created:
                MatrimonyPhoto.objects.create(profile=mp, image_url=photo, is_primary=True, is_approved=True)
                MatrimonyPreference.objects.create(
                    profile=mp,
                    preferred_gender="male" if gender == "female" else "female",
                    age_min=max(21, age - 3),
                    age_max=age + 5,
                    preferred_cities="Hyderabad, Bengaluru, Chennai",
                )
            upsert_submission(u, "matrimony", "matrimony_profile", mp.id, f"Matrimony: {mp.display_name}", ApprovalStatus.PUBLISHED)

        # 6. Local Services Module
        svc_cats = {}
        for name, slug in [
            ("Electricians", "electricians"),
            ("Plumbers", "plumbers"),
            ("AC & Appliance Repair", "ac-appliance-repair"),
            ("Home Cleaning", "home-cleaning"),
            ("Carpentry & Painting", "carpentry-painting"),
        ]:
            cat, _ = ServiceCategory.objects.get_or_create(slug=slug, defaults={"name": name})
            svc_cats[slug] = cat

        provider, _ = ServiceProvider.objects.get_or_create(
            user=provider_user,
            defaults={
                "business_name": "Secunderabad QuickFix Home Experts",
                "slug": "secunderabad-quickfix",
                "tagline": "Verified Electricians, Plumbers & AC Technicians within 60 mins",
                "experience_years": 8,
                "bio": "Licensed residential maintenance team serving Hyderabad & Secunderabad with transparent upfront INR pricing.",
                "avatar_url": "/images/modules/services.png",
                "city": "Secunderabad",
                "state": "Telangana",
                "rating_avg": Decimal("4.8"),
                "review_count": 42,
                "status": ApprovalStatus.PUBLISHED,
                "is_verified": True,
            },
        )
        for day in range(0, 6):
            ProviderAvailability.objects.get_or_create(
                provider=provider,
                day_of_week=day,
                start_time="09:00:00",
                end_time="19:00:00",
            )
        demo_services = [
            ("Certified Electrician Home Inspection & Wiring", "certified-electrician-hyderabad", "electricians", "399.00", "Per Visit", "/images/services/electrician.png", "Hyderabad", "Telangana"),
            ("Expert Plumbing Leak & Tap Replacement", "expert-plumbing-secunderabad", "plumbers", "349.00", "Per Visit", "/images/services/plumber.png", "Secunderabad", "Telangana"),
            ("Split AC Deep Jet Cleaning & Gas Check", "split-ac-jet-cleaning", "ac-appliance-repair", "599.00", "Per AC Unit", "/images/services/ac-repair.png", "Hyderabad", "Telangana"),
            ("Full 2BHK Deep Home Sanitization", "2bhk-deep-cleaning", "home-cleaning", "2499.00", "Per Home", "/images/modules/services.png", "Bengaluru", "Karnataka"),
        ]
        for title, slug, cslug, price, unit, img, city, state in demo_services:
            svc, _ = Service.objects.get_or_create(
                slug=slug,
                defaults={
                    "provider": provider,
                    "category": svc_cats[cslug],
                    "title": title,
                    "description": f"{title} with genuine spare parts, 30-day service warranty, and background-verified technicians.",
                    "base_price": Decimal(price),
                    "price_unit": unit,
                    "duration_minutes": 60,
                    "image_url": img,
                    "city": city,
                    "state": state,
                    "rating_avg": Decimal("4.8"),
                    "review_count": 24,
                    "status": ApprovalStatus.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            upsert_submission(provider_user, "services", "service", svc.id, svc.title, ApprovalStatus.PUBLISHED)

        # 7. Education Module
        edu_cats = {}
        for name, slug in [
            ("Python & Data Science", "python-data-science"),
            ("Full Stack Development", "full-stack-development"),
            ("Digital Marketing", "digital-marketing"),
            ("UI/UX & Graphic Design", "design"),
        ]:
            cat, _ = CourseCategory.objects.get_or_create(slug=slug, defaults={"name": name})
            edu_cats[slug] = cat

        instructor, _ = InstructorProfile.objects.get_or_create(
            user=instructor_user,
            defaults={
                "display_name": "Dr. Nandini Iyer",
                "slug": "dr-nandini-iyer",
                "headline": "Principal Architect & Career Mentor (12+ Years)",
                "bio": "Trained over 18,000 Indian engineering students and working professionals in Python, Django, and Cloud Systems.",
                "expertise": "Python, Django, Next.js, Data Analytics",
                "avatar_url": "/images/modules/education.png",
                "city": "Chennai",
                "status": ApprovalStatus.PUBLISHED,
                "is_verified": True,
            },
        )
        demo_courses = [
            ("Complete Python Programming & Data Analytics", "complete-python-analytics", "python-data-science", "1499.00", "beginner", "14.5", "/images/education/python-course.png"),
            ("Full Stack Web Development with Next.js & Django", "fullstack-nextjs-django", "full-stack-development", "2499.00", "intermediate", "22.0", "/images/education/fullstack-course.png"),
            ("Practical Digital Marketing & SEO Mastery", "practical-digital-marketing", "digital-marketing", "999.00", "beginner", "10.0", "/images/modules/education.png"),
            ("Free Starter: Spoken English & Interview Readiness", "free-interview-readiness", "design", "0.00", "beginner", "4.0", "/images/education/python-course.png"),
        ]
        for title, slug, cslug, price, level, hours, thumb in demo_courses:
            course, created = Course.objects.get_or_create(
                slug=slug,
                defaults={
                    "instructor": instructor,
                    "category": edu_cats[cslug],
                    "title": title,
                    "subtitle": f"Job-ready Indian industry curriculum for {title}.",
                    "description": f"Master {title} through hands-on projects, interactive quizzes, downloadable cheat-sheets, and a verified DealBay completion certificate.",
                    "thumbnail_url": thumb,
                    "price": Decimal(price),
                    "level": level,
                    "duration_hours": Decimal(hours),
                    "has_certificate": True,
                    "rating_avg": Decimal("4.9"),
                    "review_count": 35,
                    "enrollment_count": 120,
                    "status": ApprovalStatus.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            if created:
                m1 = CourseModule.objects.create(course=course, title="Module 1: Foundations & Setup", sort_order=1)
                CourseLesson.objects.create(
                    module=m1,
                    title="Welcome & Roadmap (Free Preview)",
                    content="Course overview, project architecture, and tool installation walkthrough.",
                    video_url="https://www.youtube.com/embed/rfscVS0vtbw",
                    duration_minutes=12,
                    is_free_preview=True,
                    sort_order=1,
                )
                CourseLesson.objects.create(
                    module=m1,
                    title="Core Concepts & Practical Exercise",
                    content="Deep dive into real-world patterns, exercises, and quiz validation.",
                    video_url="https://www.youtube.com/embed/rfscVS0vtbw",
                    duration_minutes=25,
                    is_free_preview=False,
                    quiz_question="Which DealBay feature protects course lesson content?",
                    quiz_options=["Public guest access", "Verified enrollment check", "CSS hiding only"],
                    quiz_correct_index=1,
                    sort_order=2,
                )
            upsert_submission(instructor_user, "education", "course", course.id, course.title, ApprovalStatus.PUBLISHED)

        # 8. Advertisements
        Advertisement.objects.get_or_create(
            title="Great Indian Tech & Handloom Festival",
            defaults={
                "subtitle": "Up to 40% off from verified Indian sellers across Electronics & Pochampally weaves.",
                "badge_text": "FEATURED DEAL",
                "cta_label": "Shop Now",
                "image_url": "/images/modules/shopping.png",
                "target_url": "/shopping",
                "placement": Advertisement.Placement.HOMEPAGE_BANNER,
                "module": "shopping",
                "status": ApprovalStatus.PUBLISHED,
                "created_by": admin_user,
            },
        )
        Advertisement.objects.get_or_create(
            title="Source Directly from Verified Indian Manufacturers",
            defaults={
                "subtitle": "Request wholesale quotations in seconds with GST-verified suppliers.",
                "badge_text": "B2B VERIFIED",
                "cta_label": "Explore B2B",
                "image_url": "/images/modules/b2b.png",
                "target_url": "/b2b",
                "placement": Advertisement.Placement.HOMEPAGE_BANNER,
                "module": "b2b",
                "status": ApprovalStatus.PUBLISHED,
                "created_by": admin_user,
            },
        )

        notify_user(
            customer_user,
            category="account",
            title="Welcome to DealBay!",
            message="Explore Shopping, B2B, Jobs, Matrimony, Local Services, and Courses under your single account.",
            link="/dashboard",
        )

        self.stdout.write(self.style.SUCCESS("DealBay Indian demonstration data seeded successfully."))

    def _ensure_user(self, email, mobile, full_name, role_codes, is_staff=False, is_superuser=False, city="Hyderabad", state="Telangana"):
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "mobile": mobile,
                "full_name": full_name,
                "is_staff": is_staff,
                "is_superuser": is_superuser,
                "is_active": True,
                "email_verified": True,
                "mobile_verified": True,
                "is_verified": True,
                "accepted_terms_at": timezone.now(),
            },
        )
        if created:
            user.set_password(DEMO_PASSWORD)
            user.save()
        UserProfile.objects.get_or_create(user=user, defaults={"city": city, "state": state})
        for code in role_codes:
            role = Role.objects.get(code=code)
            UserRole.objects.get_or_create(
                user=user,
                role=role,
                defaults={"status": UserRole.Status.APPROVED, "approved_at": timezone.now()},
            )
        return user
