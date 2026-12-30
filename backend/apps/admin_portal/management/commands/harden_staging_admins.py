import os

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User, UserSession
from apps.admin_portal.models import AdminActivityLog, AdminProfile

DEFAULT_SEEDED_DEV_EMAILS = [
    "admin@dealbay.local",
    "shopping.admin@dealbay.local",
    "classifieds.admin@dealbay.local",
    "b2b.admin@dealbay.local",
    "jobs.admin@dealbay.local",
    "matrimony.admin@dealbay.local",
    "services.admin@dealbay.local",
    "training.admin@dealbay.local",
]


class Command(BaseCommand):
    help = (
        "Safely disables seeded development admin accounts (preserving audit history) "
        "and optionally rotates the primary superadmin password via NEW_SUPERADMIN_PASSWORD env var. "
        "Defaults to --dry-run unless --apply is passed."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--apply",
            action="store_true",
            help="Actually apply changes. Without this flag, runs in dry-run preview mode.",
        )
        parser.add_argument(
            "--superadmin-email",
            default="superadmin@dealbay.local",
            help="Primary superadmin account whose password will be rotated if NEW_SUPERADMIN_PASSWORD is set.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        apply_changes = options["apply"]
        superadmin_email = options["superadmin_email"].strip().lower()
        new_pw = os.getenv("NEW_SUPERADMIN_PASSWORD", "").strip()

        targets = list(
            User.objects.filter(email__in=DEFAULT_SEEDED_DEV_EMAILS).exclude(email__iexact=superadmin_email)
        )
        mode = "APPLY" if apply_changes else "DRY-RUN"
        self.stdout.write(f"[{mode}] Found {len(targets)} seeded dev admin account(s) to deactivate (audit logs preserved):")
        for u in targets:
            self.stdout.write(f"  - {u.email} (active={u.is_active}, superuser={u.is_superuser})")

        if new_pw:
            if len(new_pw) < 16:
                self.stderr.write("ERROR: NEW_SUPERADMIN_PASSWORD must be at least 16 characters.")
                return
            self.stdout.write(f"[{mode}] Will rotate password for primary superadmin: {superadmin_email}")
        else:
            self.stdout.write(f"[{mode}] NEW_SUPERADMIN_PASSWORD not set — password rotation skipped.")

        if not apply_changes:
            self.stdout.write("Run again with --apply after reviewing the list above.")
            return

        disabled_emails = []
        for u in targets:
            if u.is_active:
                u.is_active = False
                u.save(update_fields=["is_active", "updated_at"])
                disabled_emails.append(u.email)
            AdminProfile.objects.filter(user=u).update(is_active=False)
            UserSession.objects.filter(user=u, is_active=True).update(is_active=False)
            try:
                from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

                for tok in OutstandingToken.objects.filter(user=u):
                    BlacklistedToken.objects.get_or_create(token=tok)
            except Exception:
                pass

        if new_pw:
            sa = User.objects.filter(email__iexact=superadmin_email).first()
            if sa:
                sa.set_password(new_pw)
                sa.save(update_fields=["password", "updated_at"])
                UserSession.objects.filter(user=sa, is_active=True).update(is_active=False)
                self.stdout.write(self.style.SUCCESS(f"Rotated password for {sa.email}."))
            else:
                self.stderr.write(f"WARNING: Primary superadmin '{superadmin_email}' not found.")

        AdminActivityLog.objects.create(
            admin_user=None,
            module_code="system",
            action="staging_admins_hardened",
            target_type="admin_accounts",
            description=f"Deactivated {len(disabled_emails)} seeded dev admin account(s) while preserving audit logs.",
            metadata={"disabled_emails": disabled_emails, "superadmin_rotated": bool(new_pw)},
        )
        self.stdout.write(self.style.SUCCESS(f"Hardening complete. Disabled: {len(disabled_emails)}. Audit history preserved."))
