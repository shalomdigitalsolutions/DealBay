import hashlib
import secrets
from datetime import timedelta
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from apps.accounts.models import Role, User, UserProfile, UserRole, UserVerification

DEFAULT_ROLES = [
    ("customer", "Customer", "Browse and purchase products, book services, and enroll in courses.", False),
    ("seller", "Seller", "List and sell retail products in the Shopping Marketplace.", True),
    ("business_buyer", "Business Buyer", "Send B2B enquiries and request wholesale quotations.", False),
    ("supplier", "Supplier / Manufacturer", "Create company profile and list wholesale B2B products.", True),
    ("job_seeker", "Job Seeker", "Build resume profile and apply to job openings.", False),
    ("employer", "Employer", "Create verified company profile and post job vacancies.", True),
    ("matrimony_member", "Matrimony Member", "Create a matrimonial profile and connect with matches.", False),
    ("service_provider", "Service Provider", "Offer local services and manage customer bookings.", True),
    ("instructor", "Instructor", "Create and publish digital skills courses.", True),
    ("admin", "Admin", "Platform administrator with full moderation access.", False),
    ("moderator", "Moderator", "Review and approve listings, profiles, and user reports.", False),
    ("support_staff", "Support Staff", "Handle support tickets and customer inquiries.", False),
]


def ensure_default_roles():
    for code, name, desc, req_verif in DEFAULT_ROLES:
        Role.objects.get_or_create(
            code=code,
            defaults={"name": name, "description": desc, "requires_verification": req_verif},
        )


def hash_otp(otp: str) -> str:
    return hashlib.sha256(f"{settings.SECRET_KEY}:{otp}".encode("utf-8")).hexdigest()


def create_otp_verification(user: User, kind: str, target: str) -> tuple[UserVerification, str]:
    otp = f"{secrets.randbelow(900000) + 100000}"
    verification = UserVerification.objects.create(
        user=user,
        verification_type=kind,
        target=target,
        otp_hash=hash_otp(otp),
        expires_at=timezone.now() + timedelta(minutes=15),
    )
    if kind in (UserVerification.Kind.EMAIL, UserVerification.Kind.PASSWORD_RESET):
        send_mail(
            subject="DealBay Verification Code",
            message=f"Hello {user.full_name},\n\nYour DealBay verification code is: {otp}\nThis code expires in 15 minutes.",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    return verification, otp


def verify_otp_code(user: User, kind: str, otp: str) -> bool:
    record = (
        UserVerification.objects.filter(
            user=user,
            verification_type=kind,
            verified_at__isnull=True,
            expires_at__gt=timezone.now(),
        )
        .order_by("-created_at")
        .first()
    )
    if not record:
        return False
    if record.attempts >= 5:
        return False
    if record.otp_hash != hash_otp(otp.strip()):
        record.attempts += 1
        record.save(update_fields=["attempts"])
        return False
    record.verified_at = timezone.now()
    record.save(update_fields=["verified_at"])
    if kind == UserVerification.Kind.EMAIL:
        user.email_verified = True
        user.is_verified = True
        user.save(update_fields=["email_verified", "is_verified"])
    elif kind == UserVerification.Kind.MOBILE:
        user.mobile_verified = True
        user.is_verified = True
        user.save(update_fields=["mobile_verified", "is_verified"])
    return True


def setup_new_user(user: User):
    ensure_default_roles()
    UserProfile.objects.get_or_create(user=user)
    customer_role = Role.objects.get(code="customer")
    UserRole.objects.get_or_create(
        user=user,
        role=customer_role,
        defaults={"status": UserRole.Status.APPROVED, "approved_at": timezone.now()},
    )
