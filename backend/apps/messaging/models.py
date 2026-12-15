from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel


class Conversation(TimeStampedModel):
    module = models.CharField(max_length=40, default="general", db_index=True)
    context_type = models.CharField(max_length=60, blank=True)
    context_id = models.PositiveBigIntegerField(null=True, blank=True)
    title = models.CharField(max_length=200, blank=True)

    class Meta:
        db_table = "conversations"
        ordering = ["-updated_at"]


class ConversationMember(models.Model):
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="conversation_memberships")
    joined_at = models.DateTimeField(default=timezone.now)
    last_read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "conversation_members"
        unique_together = ("conversation", "user")


class Message(TimeStampedModel):
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_messages")
    body = models.TextField()
    attachment_url = models.CharField(max_length=500, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "messages"
        ordering = ["created_at"]
