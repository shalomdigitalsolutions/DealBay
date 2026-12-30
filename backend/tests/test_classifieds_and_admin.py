from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import ensure_default_roles
from apps.admin_portal.models import AdminActivityLog, AdminModuleAssignment, AdminPermission, AdminProfile
from apps.classifieds.models import ClassifiedAd, ClassifiedCategory

User = get_user_model()


class ClassifiedsAndAdminPortalTests(APITestCase):
    def setUp(self):
        cache.clear()
        ensure_default_roles()
        call_command("seed_admin_portal", stdout=None)
        for idx, (name, slug) in enumerate(
            [("Mobiles & Tablets", "mobiles-tablets"), ("Furniture", "furniture"), ("Electronics", "electronics")],
            start=1,
        ):
            ClassifiedCategory.objects.get_or_create(slug=slug, defaults={"name": name, "sort_order": idx})

        self.customer = User.objects.create_user(
            email="buyer.test@dealbay.local",
            mobile="9777777701",
            full_name="Test Buyer",
            password="StrongPassword123!",
            email_verified=True,
            mobile_verified=True,
            is_verified=True,
        )
        self.other_user = User.objects.create_user(
            email="other.test@dealbay.local",
            mobile="9777777702",
            full_name="Other User",
            password="StrongPassword123!",
            email_verified=True,
            mobile_verified=True,
            is_verified=True,
        )
        self.super_admin = User.objects.get(email="superadmin@dealbay.local")
        self.cls_admin = User.objects.get(email="classifieds.admin@dealbay.local")
        self.cat_mob = ClassifiedCategory.objects.get(slug="mobiles-tablets")

    def _admin_login(self, email, password="DealBay@Admin2026"):
        self.client.force_authenticate(user=None)
        return self.client.post(
            "/api/v1/admin-portal/auth/login/",
            {"email": email, "password": password},
            format="json",
        )

    def test_classifieds_crud_validation_and_search_integration(self):
        # Guest cannot create
        res_guest = self.client.post("/api/v1/classifieds/ads/", {"title": "Test"}, format="json")
        self.assertEqual(res_guest.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated create validation errors
        self.client.force_authenticate(user=self.customer)
        bad_price = self.client.post(
            "/api/v1/classifieds/ads/",
            {
                "title": "Negative Price Phone",
                "description": "Should fail validation cleanly",
                "price": "-50.00",
                "category": self.cat_mob.id,
                "condition": "good",
                "location": "Madhapur, Hyderabad",
                "city": "Hyderabad",
                "seller_name": "Test Buyer",
                "seller_phone": "9777777701",
            },
            format="json",
        )
        self.assertEqual(bad_price.status_code, status.HTTP_400_BAD_REQUEST)

        bad_images = self.client.post(
            "/api/v1/classifieds/ads/",
            {
                "title": "Too Many Photos Phone",
                "description": "More than 5 images should fail",
                "price": "10000.00",
                "category": self.cat_mob.id,
                "condition": "good",
                "location": "Madhapur, Hyderabad",
                "city": "Hyderabad",
                "seller_name": "Test Buyer",
                "seller_phone": "9777777701",
                "images": ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"],
            },
            format="json",
        )
        self.assertEqual(bad_images.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid create
        ok_res = self.client.post(
            "/api/v1/classifieds/ads/",
            {
                "title": "Pixel Demo Phone 128GB",
                "description": "Clean phone with original charger and bill.",
                "price": "28500.00",
                "category": self.cat_mob.id,
                "condition": "like_new",
                "location": "Madhapur, Hyderabad",
                "city": "Hyderabad",
                "seller_name": "Test Buyer",
                "seller_phone": "9777777701",
            },
            format="json",
        )
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED, ok_res.data)
        ad_id = ok_res.data["id"]
        self.assertIsNotNone(ok_res.data["expires_at"])

        # Other user cannot PATCH or mark sold or DELETE
        self.client.force_authenticate(user=self.other_user)
        self.assertEqual(
            self.client.patch(f"/api/v1/classifieds/ads/{ad_id}/", {"price": "100.00"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f"/api/v1/classifieds/ads/{ad_id}/mark-sold/", format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f"/api/v1/classifieds/ads/{ad_id}/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Contact seller & saved toggle validation
        bad_save = self.client.post("/api/v1/classifieds/saved/", {"ad_id": "abc"}, format="json")
        self.assertEqual(bad_save.status_code, status.HTTP_400_BAD_REQUEST)
        good_save = self.client.post("/api/v1/classifieds/saved/", {"ad_id": ad_id}, format="json")
        self.assertTrue(good_save.data["saved"])

        msg_res = self.client.post(
            f"/api/v1/classifieds/ads/{ad_id}/contact/",
            {"message": "Is the phone available for pickup today?"},
            format="json",
        )
        self.assertEqual(msg_res.status_code, status.HTTP_200_OK)

        # Global search, Homepage aggregate, and Analytics include classifieds
        search_res = self.client.get("/api/v1/search/?q=Pixel&module=classifieds")
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_res.data["results"]["classifieds"]), 1)

        home_res = self.client.get("/api/v1/homepage/")
        self.assertEqual(home_res.status_code, status.HTTP_200_OK)
        self.assertIn("latest_classifieds", home_res.data)

        self.client.force_authenticate(user=self.super_admin)
        ana_res = self.client.get("/api/v1/analytics/summary/")
        self.assertEqual(ana_res.status_code, status.HTTP_200_OK)
        mod_codes = [m["module"] for m in ana_res.data["modules"]]
        self.assertIn("classifieds", mod_codes)

        # Owner can edit, see ?mine=1, and mark sold -> hidden publicly
        self.client.force_authenticate(user=self.customer)
        patch_res = self.client.patch(f"/api/v1/classifieds/ads/{ad_id}/", {"price": "26999.00"}, format="json")
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["price"], "26999.00")

        mine_res = self.client.get("/api/v1/classifieds/ads/?mine=1")
        self.assertEqual(mine_res.data["count"], 1)

        sold_res = self.client.post(f"/api/v1/classifieds/ads/{ad_id}/mark-sold/", format="json")
        self.assertEqual(sold_res.data["status"], "sold")

        self.client.force_authenticate(user=None)
        hidden_res = self.client.get(f"/api/v1/classifieds/ads/{ad_id}/")
        self.assertEqual(hidden_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_admin_portal_rbac_granular_perms_and_exports(self):
        # Customer denied admin login
        self.assertEqual(
            self._admin_login("buyer.test@dealbay.local", "StrongPassword123!").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Super Admin commission validation & CSV exports
        sa_tok = self._admin_login("superadmin@dealbay.local").data["tokens"]["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")

        bad_comm = self.client.patch(
            "/api/v1/admin-portal/super-admin/modules/shopping/",
            {"commission_rate": 150},
            format="json",
        )
        self.assertEqual(bad_comm.status_code, status.HTTP_400_BAD_REQUEST)

        for ds in ("users", "products", "classifieds", "jobs", "payments", "activity-logs", "businesses", "matrimony", "services", "courses"):
            exp = self.client.get(f"/api/v1/admin-portal/super-admin/export/{ds}/")
            self.assertEqual(exp.status_code, status.HTTP_200_OK, ds)
            self.assertIn("text/csv", exp.get("Content-Type", ""))

        # Module admin isolation across all 7 modules
        mods = ["shopping", "classifieds", "b2b", "jobs", "matrimony", "services", "training"]
        for own in mods:
            tok = self._admin_login(f"{own}.admin@dealbay.local").data["tokens"]["access"]
            self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")
            self.assertEqual(self.client.get(f"/api/v1/admin-portal/modules/{own}/").status_code, status.HTTP_200_OK)
            self.assertEqual(self.client.get("/api/v1/admin-portal/super-admin/overview/").status_code, status.HTTP_403_FORBIDDEN)
            for other in mods:
                if other != own:
                    self.assertEqual(
                        self.client.get(f"/api/v1/admin-portal/modules/{other}/").status_code,
                        status.HTTP_403_FORBIDDEN,
                    )

        # Classifieds reject / expire / approve lifecycle & granular permission check
        ad = ClassifiedAd.objects.create(
            owner=self.customer,
            category=self.cat_mob,
            title="Test Moderation Ad",
            slug="test-mod-ad-1",
            description="Testing admin moderation states",
            price="5000.00",
            condition="good",
            location="Kukatpally, Hyderabad",
            city="Hyderabad",
            seller_name="Test Buyer",
            seller_phone="9777777701",
            status=ClassifiedAd.Status.PENDING_REVIEW,
        )
        cls_tok = self._admin_login("classifieds.admin@dealbay.local").data["tokens"]["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cls_tok}")

        rej = self.client.post(
            "/api/v1/admin-portal/modules/classifieds/",
            {"entity": "ad", "action": "reject", "id": ad.id, "note": "Blurred photos"},
            format="json",
        )
        self.assertEqual(rej.status_code, status.HTTP_200_OK)
        ad.refresh_from_db()
        self.assertEqual(ad.status, ClassifiedAd.Status.REJECTED)
        self.assertEqual(ad.rejection_reason, "Blurred photos")

        exp_res = self.client.post(
            "/api/v1/admin-portal/modules/classifieds/",
            {"entity": "ad", "action": "expire", "id": ad.id},
            format="json",
        )
        self.assertEqual(exp_res.status_code, status.HTTP_200_OK)
        ad.refresh_from_db()
        self.assertEqual(ad.status, ClassifiedAd.Status.EXPIRED)

        # Downgrade classifieds admin to view-only -> delete MUST return 403
        view_perm = AdminPermission.objects.get(code="view")
        assign = AdminModuleAssignment.objects.get(admin_profile__user=self.cls_admin)
        assign.permissions.set([view_perm])
        denied_del = self.client.post(
            "/api/v1/admin-portal/modules/classifieds/",
            {"entity": "ad", "action": "delete", "id": ad.id},
            format="json",
        )
        self.assertEqual(denied_del.status_code, status.HTTP_403_FORBIDDEN)

        # Verify activity logs recorded
        self.assertTrue(AdminActivityLog.objects.filter(action="classified_reject").exists())
        self.assertTrue(AdminActivityLog.objects.filter(action="unauthorized_access_attempt").exists())

        # Create, reset password, deactivate, and remove a new module admin as Super Admin
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")
        created = self.client.post(
            "/api/v1/admin-portal/super-admin/admins/",
            {
                "full_name": "Temp Admin",
                "email": "temp.admin@dealbay.local",
                "mobile": "9666666600",
                "password": "TempPassword123!",
                "module_code": "jobs",
                "permissions": ["view", "approve"],
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        ap_id = created.data["id"]

        reset = self.client.post(
            f"/api/v1/admin-portal/super-admin/admins/{ap_id}/reset-password/",
            {"new_password": "ResetPassword456!"},
            format="json",
        )
        self.assertEqual(reset.status_code, status.HTTP_200_OK)

        deact = self.client.patch(
            f"/api/v1/admin-portal/super-admin/admins/{ap_id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(deact.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self._admin_login("temp.admin@dealbay.local", "ResetPassword456!").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")
        rem = self.client.delete(f"/api/v1/admin-portal/super-admin/admins/{ap_id}/")
        self.assertEqual(rem.status_code, status.HTTP_200_OK)
        self.assertFalse(AdminProfile.objects.filter(pk=ap_id).exists())

    def test_security_hardening_uploads_pii_pagination_expiry_and_webhook(self):
        import hashlib
        import hmac
        import io
        import json
        from datetime import timedelta

        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from django.utils import timezone
        from PIL import Image
        from rest_framework.exceptions import ValidationError as DRFValidationError

        from apps.common.uploads import _sanitize_folder, validate_uploaded_file
        from apps.payments.models import Payment

        # 1. Upload validation rejects disguised HTML pretending to be .jpg
        fake_jpg = SimpleUploadedFile("evil.jpg", b"<html><script>alert(1)</script></html>", content_type="image/jpeg")
        with self.assertRaises(DRFValidationError):
            validate_uploaded_file(fake_jpg, kind="image")

        # 2. Upload validation accepts real PNG binary & sanitizes traversal folder
        buf = io.BytesIO()
        Image.new("RGB", (8, 8), color=(8, 121, 232)).save(buf, format="PNG")
        real_png = SimpleUploadedFile("ok.png", buf.getvalue(), content_type="image/png")
        self.assertEqual(validate_uploaded_file(real_png, kind="image"), ".png")
        self.assertEqual(_sanitize_folder("../../etc/passwd"), "general")

        # 3. PII masking on unauthenticated classifieds list + pagination metadata
        ad = ClassifiedAd.objects.create(
            owner=self.customer,
            category=self.cat_mob,
            title="Past Expiry Test Phone",
            slug="past-expiry-phone",
            description="Testing masking and auto expiry",
            price="12000.00",
            condition="good",
            location="Madhapur, Hyderabad",
            city="Hyderabad",
            seller_name="Test Buyer",
            seller_phone="9876543210",
            status=ClassifiedAd.Status.ACTIVE,
            expires_at=timezone.now() - timedelta(days=2),
        )
        self.client.force_authenticate(user=None)
        self.client.credentials()
        list_res = self.client.get("/api/v1/classifieds/ads/?page=1&page_size=5")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertIn("total_pages", list_res.data)
        self.assertIn("•", list_res.data["results"][0]["seller_phone"])

        # 4. Auto-expiry command expires past-due active ads
        call_command("expire_classifieds", stdout=io.StringIO())
        ad.refresh_from_db()
        self.assertEqual(ad.status, ClassifiedAd.Status.EXPIRED)

        # 5. Razorpay webhook HMAC verification (bad sig -> 400, valid captured -> 200)
        payment = Payment.objects.create(
            user=self.customer,
            order_reference="DB-WH-TEST-1",
            module="shopping",
            target_type="order",
            target_id=9999,
            amount="1500.00",
            razorpay_order_id="order_wh_test_1",
            status=Payment.Status.PENDING,
        )
        body = json.dumps({
            "event": "payment.captured",
            "payload": {"payment": {"entity": {"order_id": "order_wh_test_1", "id": "pay_wh_1"}}},
        }).encode("utf-8")
        with override_settings(RAZORPAY_WEBHOOK_SECRET="whsec_test_12345"):
            bad = self.client.post("/api/v1/payments/webhook/", data=body, content_type="application/json", HTTP_X_RAZORPAY_SIGNATURE="bad")
            self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)
            sig = hmac.new(b"whsec_test_12345", body, hashlib.sha256).hexdigest()
            good = self.client.post("/api/v1/payments/webhook/", data=body, content_type="application/json", HTTP_X_RAZORPAY_SIGNATURE=sig)
            self.assertEqual(good.status_code, status.HTTP_200_OK)
        payment.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.PAID)

    def test_round3_regressions_refund_sync_detail_pii_pdf_and_cursor_pagination(self):
        from apps.payments.models import Payment, Refund
        from apps.shopping.models import Order
        from apps.common.uploads import validate_uploaded_file
        from django.core.files.uploadedfile import SimpleUploadedFile
        from rest_framework.exceptions import ValidationError as DRFValidationError

        # Fix #1 & #2: Double refund processing blocked & Order synced to refunded
        order = Order.objects.create(
            order_number="DB-R3-ORD-1", user=self.customer,
            shipping_address_snapshot={"city": "Hyderabad"},
            subtotal="2000.00", total_amount="2000.00", status="confirmed", payment_status="paid",
        )
        pay = Payment.objects.create(
            user=self.customer, order_reference="DB-R3-PAY-1", module="shopping",
            target_type="order", target_id=order.id, amount="2000.00",
            razorpay_order_id="order_r3_1", status=Payment.Status.PAID,
        )
        refund = Refund.objects.create(payment=pay, requested_by=self.customer, amount="2000.00", reason="Damaged")
        self.client.force_authenticate(user=self.super_admin)
        r1 = self.client.post(f"/api/v1/payments/refunds/{refund.id}/process/", {"action": "approve"}, format="json")
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        r2 = self.client.post(f"/api/v1/payments/refunds/{refund.id}/process/", {"action": "approve"}, format="json")
        self.assertEqual(r2.status_code, status.HTTP_400_BAD_REQUEST)
        order.refresh_from_db()
        self.assertEqual(order.status, "refunded")
        self.assertEqual(order.payment_status, "refunded")

        # Fix #3: Unauthenticated detail API masks seller_phone
        created = []
        for i in range(5):
            created.append(ClassifiedAd.objects.create(
                owner=self.customer, category=self.cat_mob,
                title=f"Cursor Ad {i}", slug=f"cursor-ad-{i}",
                description="Pagination test item", price=str(1000 + i * 100),
                condition="good", location="Madhapur, Hyderabad", city="Hyderabad",
                seller_name="Seller X", seller_phone="9876543210", status="active",
                is_featured=(i == 0),
            ))
        self.client.force_authenticate(user=None)
        det = self.client.get(f"/api/v1/classifieds/ads/{created[0].id}/")
        self.assertEqual(det.status_code, status.HTTP_200_OK)
        self.assertIn("•", det.data["seller_phone"])

        # Fix #4: Document magic-byte checks reject fake PDF/DOCX/DOC, accept real PDF
        for fname, content in [
            ("fake.pdf", b"not a real pdf"),
            ("fake.docx", b"not a zip file"),
            ("fake.doc", b"not an ole file"),
        ]:
            with self.assertRaises(DRFValidationError):
                validate_uploaded_file(SimpleUploadedFile(fname, content), kind="document")
        real_pdf = SimpleUploadedFile("ok.pdf", b"%PDF-1.4\n%test")
        self.assertEqual(validate_uploaded_file(real_pdf, kind="document"), ".pdf")

        # Part C: Keyset / cursor pagination yields zero duplicates and zero missing rows
        seen_ids = []
        cursor = None
        for _ in range(10):
            url = "/api/v1/classifieds/ads/?pagination=cursor&page_size=2"
            if cursor:
                url += f"&cursor={cursor}"
            res = self.client.get(url)
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            seen_ids.extend(item["id"] for item in res.data["results"])
            cursor = res.data.get("next_cursor")
            if not res.data.get("has_more"):
                break
        self.assertEqual(len(seen_ids), len(set(seen_ids)), "Duplicate ads returned across cursor pages!")
        self.assertEqual(set(seen_ids), {ad.id for ad in created}, "Missing ads during cursor pagination!")
        bad_cur = self.client.get("/api/v1/classifieds/ads/?cursor=not-valid-base64")
        self.assertEqual(bad_cur.status_code, status.HTTP_400_BAD_REQUEST)


