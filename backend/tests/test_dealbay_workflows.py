from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import Role, UserRole
from apps.accounts.services import ensure_default_roles
from apps.b2b.models import B2BCategory
from apps.education.models import CourseCategory
from apps.jobs.models import JobCategory
from apps.moderation.models import ListingSubmission
from apps.services.models import ServiceCategory
from apps.shopping.models import ProductCategory

User = get_user_model()


@override_settings(DEBUG=True)
class DealBayFullWorkflowTests(APITestCase):
    def setUp(self):
        cache.clear()
        ensure_default_roles()
        self.admin = User.objects.create_superuser(
            email="admin.test@dealbay.local",
            mobile="9888888800",
            full_name="Test Admin",
            password="StrongPassword123!",
        )
        self.user_a = self._register_and_verify("arun.test@dealbay.local", "9888888801", "Arun Kumar")
        self.user_b = self._register_and_verify("priya.test@dealbay.local", "9888888802", "Priya Nair")

        self.shop_cat = ProductCategory.objects.create(name="Electronics", slug="electronics")
        self.b2b_cat = B2BCategory.objects.create(name="Textiles", slug="textiles")
        self.job_cat = JobCategory.objects.create(name="Software", slug="software")
        self.svc_cat = ServiceCategory.objects.create(name="Electricians", slug="electricians")
        self.edu_cat = CourseCategory.objects.create(name="Python", slug="python")

    def _register_and_verify(self, email, mobile, full_name):
        res = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": full_name,
                "email": email,
                "mobile": mobile,
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "accept_terms": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        otp = res.data["dev_verification_otp"]
        verify_res = self.client.post(
            "/api/v1/auth/verify/",
            {"identifier": email, "verification_type": "email", "otp": otp},
            format="json",
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        return User.objects.get(email=email)

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_auth_duplicate_mobile_login_and_password_reset(self):
        # Duplicate email rejected
        dup = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Duplicate",
                "email": "arun.test@dealbay.local",
                "mobile": "9888888899",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "accept_terms": True,
            },
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Login with mobile number
        login_res = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "9888888801", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_res.data["tokens"])

        # Forgot & reset password
        fp = self.client.post("/api/v1/auth/forgot-password/", {"identifier": "9888888801"}, format="json")
        self.assertEqual(fp.status_code, status.HTTP_200_OK)
        reset_otp = fp.data["dev_reset_otp"]
        rp = self.client.post(
            "/api/v1/auth/reset-password/",
            {
                "identifier": "arun.test@dealbay.local",
                "otp": reset_otp,
                "new_password": "NewStrongPassword456!",
                "confirm_password": "NewStrongPassword456!",
            },
            format="json",
        )
        self.assertEqual(rp.status_code, status.HTTP_200_OK)

    def test_shopping_end_to_end_and_security(self):
        # Guest cannot add to cart
        self.client.force_authenticate(user=None)
        guest_cart = self.client.post("/api/v1/shopping/cart/items/", {"product_id": 1, "quantity": 1}, format="json")
        self.assertEqual(guest_cart.status_code, status.HTTP_401_UNAUTHORIZED)

        # User A becomes seller
        self._auth(self.user_a)
        s_res = self.client.post(
            "/api/v1/shopping/sellers/",
            {"store_name": "Arun Electronics", "city": "Hyderabad", "state": "Telangana", "description": "Retail"},
            format="json",
        )
        self.assertEqual(s_res.status_code, status.HTTP_201_CREATED)
        seller_sub = ListingSubmission.objects.get(target_type="seller_profile", target_id=s_res.data["id"])

        # Seller cannot approve own submission
        self_approve = self.client.post(f"/api/v1/management/approvals/{seller_sub.id}/approve/", format="json")
        self.assertEqual(self_approve.status_code, status.HTTP_403_FORBIDDEN)

        # Admin approves seller
        self._auth(self.admin)
        self.assertEqual(
            self.client.post(f"/api/v1/management/approvals/{seller_sub.id}/approve/", format="json").status_code,
            status.HTTP_200_OK,
        )

        # Seller creates product -> hidden publicly until approved
        self._auth(self.user_a)
        p_res = self.client.post(
            "/api/v1/shopping/products/",
            {
                "category": self.shop_cat.id,
                "title": "Deccan 5G Phone",
                "brand": "Deccan",
                "description": "Fast 5G Indian smartphone",
                "price": "12999.00",
                "mrp": "15999.00",
                "stock_quantity": 5,
                "city": "Hyderabad",
                "state": "Telangana",
                "image_urls": ["/images/shopping/smartphone.png"],
            },
            format="json",
        )
        self.assertEqual(p_res.status_code, status.HTTP_201_CREATED)
        product_id = p_res.data["id"]

        # Guest cannot see pending product
        self.client.force_authenticate(user=None)
        pub_list = self.client.get("/api/v1/shopping/products/")
        self.assertEqual(len(pub_list.data["results"]), 0)

        # Admin approves product -> becomes public
        self._auth(self.admin)
        prod_sub = ListingSubmission.objects.get(target_type="product", target_id=product_id)
        self.client.post(f"/api/v1/management/approvals/{prod_sub.id}/approve/", format="json")

        # User B cannot edit User A's product
        self._auth(self.user_b)
        edit_res = self.client.patch(f"/api/v1/shopping/products/{product_id}/", {"price": "10.00"}, format="json")
        self.assertEqual(edit_res.status_code, status.HTTP_403_FORBIDDEN)

        # User B adds to cart, checks out, and pays via Razorpay sandbox
        self.assertEqual(
            self.client.post("/api/v1/shopping/cart/items/", {"product_id": product_id, "quantity": 1}, format="json").status_code,
            status.HTTP_201_CREATED,
        )
        order_res = self.client.post(
            "/api/v1/shopping/orders/",
            {
                "shipping_address": {
                    "full_name": "Priya Nair",
                    "phone": "9888888802",
                    "address_line1": "MG Road",
                    "city": "Bengaluru",
                    "state": "Karnataka",
                    "pincode": "560001",
                }
            },
            format="json",
        )
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        order_id = order_res.data["id"]

        pay_create = self.client.post(
            "/api/v1/payments/create/",
            {"module": "shopping", "target_type": "order", "target_id": order_id},
            format="json",
        )
        self.assertEqual(pay_create.status_code, status.HTTP_201_CREATED)
        rp_order_id = pay_create.data["razorpay"]["order_id"]

        # Bad signature fails
        bad_verify = self.client.post(
            "/api/v1/payments/verify/",
            {"razorpay_order_id": rp_order_id, "razorpay_payment_id": "pay_fake", "razorpay_signature": "bad_sig"},
            format="json",
        )
        self.assertEqual(bad_verify.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid sandbox confirm succeeds
        good_verify = self.client.post(
            "/api/v1/payments/verify/",
            {"razorpay_order_id": rp_order_id, "sandbox_confirm": True},
            format="json",
        )
        self.assertEqual(good_verify.status_code, status.HTTP_200_OK)
        self.assertEqual(good_verify.data["payment"]["status"], "paid")

        # User B can now review the purchased product
        rev_res = self.client.post(
            f"/api/v1/shopping/products/{product_id}/reviews/",
            {"rating": 5, "title": "Great phone", "comment": "Smooth performance!"},
            format="json",
        )
        self.assertEqual(rev_res.status_code, status.HTTP_201_CREATED)

        # Slug lookup, Shopping Home, PIN check, Seller Dashboard, and Pause toggle
        slug = p_res.data["slug"]
        slug_res = self.client.get(f"/api/v1/shopping/products/{slug}/")
        self.assertEqual(slug_res.status_code, status.HTTP_200_OK)
        home_res = self.client.get("/api/v1/shopping/home/")
        self.assertEqual(home_res.status_code, status.HTTP_200_OK)
        pin_res = self.client.get("/api/v1/shopping/pincode/500081/")
        self.assertEqual(pin_res.status_code, status.HTTP_200_OK)
        self.assertTrue(pin_res.data["serviceable"])
        self._auth(self.user_a)
        dash_res = self.client.get("/api/v1/shopping/seller/dashboard/")
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_res.data["stats"]["published_products"], 1)

    def test_b2b_jobs_matrimony_services_education_workflows(self):
        # 1. B2B
        self._auth(self.user_a)
        b_res = self.client.post(
            "/api/v1/b2b/businesses/",
            {"company_name": "Telangana Looms Co", "business_type": "manufacturer", "industry": "Textiles", "description": "Wholesale", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        b_sub = ListingSubmission.objects.get(target_type="business_profile", target_id=b_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{b_sub.id}/approve/", format="json")

        self._auth(self.user_a)
        bl_res = self.client.post(
            "/api/v1/b2b/listings/",
            {"category": self.b2b_cat.id, "title": "Cotton Yarn Cones", "description": "Bulk yarn", "min_order_quantity": 50, "unit_label": "Kg", "price_min": "210", "price_max": "240", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        bl_sub = ListingSubmission.objects.get(target_type="b2b_listing", target_id=bl_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{bl_sub.id}/approve/", format="json")

        self._auth(self.user_b)
        rfq_res = self.client.post(
            "/api/v1/b2b/quotations/requests/",
            {"listing": bl_res.data["id"], "quantity": 100, "delivery_city": "Bengaluru", "requirements": "Need GST invoice"},
            format="json",
        )
        self.assertEqual(rfq_res.status_code, status.HTTP_201_CREATED)

        self._auth(self.user_a)
        quote_res = self.client.post(
            "/api/v1/b2b/quotations/",
            {"request_id": rfq_res.data["id"], "unit_price": "220.00", "delivery_timeline": "5 days"},
            format="json",
        )
        self.assertEqual(quote_res.status_code, status.HTTP_201_CREATED)

        # 2. Jobs
        emp_res = self.client.post(
            "/api/v1/jobs/employers/",
            {"company_name": "Hyd Softworks", "industry": "IT", "description": "Tech", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        emp_sub = ListingSubmission.objects.get(target_type="employer_profile", target_id=emp_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{emp_sub.id}/approve/", format="json")

        self._auth(self.user_a)
        j_res = self.client.post(
            "/api/v1/jobs/listings/",
            {"category": self.job_cat.id, "title": "Python Engineer", "description": "Django role", "qualifications": "B.Tech", "skills_required": "Python, Django", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        j_sub = ListingSubmission.objects.get(target_type="job", target_id=j_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{j_sub.id}/approve/", format="json")

        self._auth(self.user_b)
        app_res = self.client.post("/api/v1/jobs/applications/", {"job": j_res.data["id"], "cover_letter": "Interested!"}, format="json")
        self.assertEqual(app_res.status_code, status.HTTP_201_CREATED)

        self._auth(self.user_a)
        sh_res = self.client.post(f"/api/v1/jobs/applications/{app_res.data['id']}/status/", {"status": "shortlisted"}, format="json")
        self.assertEqual(sh_res.data["status"], "shortlisted")

        # 3. Matrimony privacy & matching
        self._auth(self.user_a)
        mp_a = self.client.post(
            "/api/v1/matrimony/profiles/",
            {"display_name": "Arun K.", "gender": "male", "age": 28, "education": "B.Tech", "occupation": "Engineer", "city": "Hyderabad", "state": "Telangana", "about_me": "Demo", "contact_phone": "9888888801", "photo_visibility": "accepted_only"},
            format="json",
        )
        self._auth(self.user_b)
        mp_b = self.client.post(
            "/api/v1/matrimony/profiles/",
            {"display_name": "Priya N.", "gender": "female", "age": 26, "education": "MBA", "occupation": "Analyst", "city": "Bengaluru", "state": "Karnataka", "about_me": "Demo", "contact_phone": "9888888802", "photo_visibility": "members_only"},
            format="json",
        )
        self._auth(self.admin)
        for pid in (mp_a.data["id"], mp_b.data["id"]):
            sub = ListingSubmission.objects.get(target_type="matrimony_profile", target_id=pid)
            self.client.post(f"/api/v1/management/approvals/{sub.id}/approve/", format="json")

        # Guest cannot see contact_phone
        self.client.force_authenticate(user=None)
        guest_m = self.client.get(f"/api/v1/matrimony/profiles/{mp_a.data['id']}/")
        self.assertEqual(guest_m.data["contact_phone"], "")

        # Mutual interest unlocks contact_phone
        self._auth(self.user_b)
        int_res = self.client.post("/api/v1/matrimony/interests/", {"recipient": mp_a.data["id"]}, format="json")
        self.assertEqual(int_res.status_code, status.HTTP_201_CREATED)
        self._auth(self.user_a)
        self.client.post(f"/api/v1/matrimony/interests/{int_res.data['id']}/decision/", {"decision": "accept"}, format="json")

        self._auth(self.user_b)
        matched_m = self.client.get(f"/api/v1/matrimony/profiles/{mp_a.data['id']}/")
        self.assertEqual(matched_m.data["contact_phone"], "9888888801")

        # 4. Services
        self._auth(self.user_a)
        sp_res = self.client.post(
            "/api/v1/services/providers/",
            {"business_name": "QuickWire Hyd", "bio": "Electrician", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        sp_sub = ListingSubmission.objects.get(target_type="service_provider", target_id=sp_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{sp_sub.id}/approve/", format="json")

        self._auth(self.user_a)
        sv_res = self.client.post(
            "/api/v1/services/listings/",
            {"category": self.svc_cat.id, "title": "Fan Repair", "description": "Quick fix", "base_price": "299.00", "city": "Hyderabad", "state": "Telangana"},
            format="json",
        )
        sv_sub = ListingSubmission.objects.get(target_type="service", target_id=sv_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{sv_sub.id}/approve/", format="json")

        self._auth(self.user_b)
        bk_res = self.client.post(
            "/api/v1/services/bookings/",
            {"service": sv_res.data["id"], "booking_date": "2026-12-20", "time_slot": "10:00 AM - 12:00 PM", "service_address": "Jubilee Hills", "city": "Hyderabad"},
            format="json",
        )
        self.assertEqual(bk_res.status_code, status.HTTP_201_CREATED)

        # 5. Education
        self._auth(self.user_a)
        ins_res = self.client.post(
            "/api/v1/education/instructors/",
            {"display_name": "Arun Mentor", "headline": "Python Trainer", "bio": "10 yrs", "expertise": "Python"},
            format="json",
        )
        ins_sub = ListingSubmission.objects.get(target_type="instructor_profile", target_id=ins_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{ins_sub.id}/approve/", format="json")

        self._auth(self.user_a)
        c_res = self.client.post(
            "/api/v1/education/courses/",
            {
                "category": self.edu_cat.id,
                "title": "Free Python Basics",
                "description": "Learn Python",
                "price": "0.00",
                "initial_modules": [
                    {"title": "Intro", "lessons": [{"title": "Locked Lesson", "content": "Secret lesson text", "is_free_preview": False}]}
                ],
            },
            format="json",
        )
        c_sub = ListingSubmission.objects.get(target_type="course", target_id=c_res.data["id"])
        self._auth(self.admin)
        self.client.post(f"/api/v1/management/approvals/{c_sub.id}/approve/", format="json")

        # User B cannot see locked lesson content before enrollment
        self._auth(self.user_b)
        course_before = self.client.get(f"/api/v1/education/courses/{c_res.data['id']}/")
        self.assertEqual(course_before.data["modules"][0]["lessons"][0]["content"], "")

        # Enroll and complete lesson -> certificate generated
        enr_res = self.client.post("/api/v1/education/enrollments/", {"course": c_res.data["id"]}, format="json")
        self.assertEqual(enr_res.status_code, status.HTTP_201_CREATED)
        lesson_id = course_before.data["modules"][0]["lessons"][0]["id"]
        comp_res = self.client.post(f"/api/v1/education/lessons/{lesson_id}/complete/", {}, format="json")
        self.assertEqual(comp_res.data["progress_percent"], 100)
        self.assertIsNotNone(comp_res.data["certificate"])

    def test_admin_cannot_approve_own_listing_and_rejection_hides_listing(self):
        self._auth(self.admin)
        s_res = self.client.post(
            "/api/v1/shopping/sellers/",
            {"store_name": "Admin Store", "city": "Hyderabad", "state": "Telangana", "description": "Test"},
            format="json",
        )
        sub = ListingSubmission.objects.get(target_type="seller_profile", target_id=s_res.data["id"])
        res = self.client.post(f"/api/v1/management/approvals/{sub.id}/approve/", format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Rejection requires reason and keeps seller hidden
        self._auth(self.user_a)
        sp = self.client.post(
            "/api/v1/services/providers/",
            {"business_name": "Pending Co", "bio": "Test", "city": "Pune", "state": "Maharashtra"},
            format="json",
        )
        sp_sub = ListingSubmission.objects.get(target_type="service_provider", target_id=sp.data["id"])
        self._auth(self.admin)
        rej = self.client.post(
            f"/api/v1/management/approvals/{sp_sub.id}/reject/",
            {"reason": "Missing verification document"},
            format="json",
        )
        self.assertEqual(rej.status_code, status.HTTP_200_OK)
        self.assertEqual(rej.data["status"], "rejected")
        self.client.force_authenticate(user=None)
        pub = self.client.get("/api/v1/services/providers/")
        self.assertEqual(len(pub.data["results"]), 0)
