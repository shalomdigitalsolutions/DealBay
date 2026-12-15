from django.conf import settings
from django.core.mail import send_mail

from apps.notifications.models import Notification


def notify_user(
    user,
    category: str,
    title: str,
    message: str,
    link: str = "",
    metadata: dict | None = None,
    send_email: bool = False,
):
    notif = Notification.objects.create(
        user=user,
        category=category,
        title=title[:180],
        message=message,
        link=link[:300],
        metadata=metadata or {},
    )
    if send_email and getattr(user, "email", None):
        send_mail(
            subject=f"DealBay: {title}",
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    return notif
