from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.classifieds.models import ClassifiedAd


class Command(BaseCommand):
    help = "Marks active classified advertisements past their expires_at timestamp as expired."

    @transaction.atomic
    def handle(self, *args, **options):
        now = timezone.now()
        due_qs = ClassifiedAd.objects.select_related("owner").filter(
            status=ClassifiedAd.Status.ACTIVE,
            expires_at__isnull=False,
            expires_at__lte=now,
        )
        expired_items = list(due_qs.values_list("id", "title", "owner_id"))
        if not expired_items:
            self.stdout.write("No classified ads due for expiry.")
            return

        ids = [row[0] for row in expired_items]
        updated = ClassifiedAd.objects.filter(id__in=ids).update(
            status=ClassifiedAd.Status.EXPIRED,
            updated_at=now,
        )

        try:
            from apps.admin_portal.models import AdminActivityLog
            from apps.notifications.models import Notification

            AdminActivityLog.objects.create(
                admin_user=None,
                module_code="classifieds",
                action="classifieds_auto_expired",
                target_type="classified_ad",
                description=f"Automatically expired {updated} classified advertisement(s).",
                metadata={"ad_ids": ids[:50]},
            )
            notifs = [
                Notification(
                    user_id=owner_id,
                    category="listing",
                    title="Classified Ad Expired",
                    message=f"Your listing '{title}' has expired after 30 days. You can repost or renew it anytime.",
                    link="/classifieds",
                )
                for _ad_id, title, owner_id in expired_items
                if owner_id
            ]
            if notifs:
                Notification.objects.bulk_create(notifs)
        except Exception:
            pass

        self.stdout.write(self.style.SUCCESS(f"Expired {updated} classified advertisement(s)."))
