from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.messaging.models import Conversation, ConversationMember, Message
from apps.notifications.services import notify_user

User = get_user_model()


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)

    class Meta:
        model = Message
        fields = ("id", "conversation", "sender", "sender_name", "body", "attachment_url", "is_read", "created_at")
        read_only_fields = ("sender", "sender_name", "is_read", "created_at")


class ConversationMemberInfoSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = ConversationMember
        fields = ("user_id", "full_name", "last_read_at")


class ConversationSerializer(serializers.ModelSerializer):
    participants = ConversationMemberInfoSerializer(source="members", many=True, read_only=True)
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = (
            "id",
            "module",
            "context_type",
            "context_id",
            "title",
            "participants",
            "last_message",
            "unread_count",
            "updated_at",
        )

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at").first()
        return MessageSerializer(msg).data if msg else None

    def get_unread_count(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return 0
        return obj.messages.filter(is_read=False).exclude(sender=request.user).count()


def _check_matrimony_chat_allowed(sender, recipient):
    from apps.matrimony.models import MatrimonyInterest, ProfileBlock

    if ProfileBlock.objects.filter(blocker=recipient, blocked_user=sender).exists():
        raise PermissionDenied("You cannot message this user due to privacy settings.")
    if ProfileBlock.objects.filter(blocker=sender, blocked_user=recipient).exists():
        raise PermissionDenied("Unblock this profile before sending messages.")
    has_match = MatrimonyInterest.objects.filter(
        status="accepted",
    ).filter(
        sender__user=sender, recipient__user=recipient
    ).exists() or MatrimonyInterest.objects.filter(
        status="accepted", sender__user=recipient, recipient__user=sender
    ).exists()
    if not has_match:
        raise PermissionDenied("Messaging in Matrimony is only permitted after mutual interest acceptance.")


class ConversationListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ConversationSerializer

    def get_queryset(self):
        return Conversation.objects.filter(members__user=self.request.user).distinct()

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        recipient_id = request.data.get("recipient_id")
        if not recipient_id:
            raise ValidationError({"recipient_id": "Recipient user ID is required."})
        if int(recipient_id) == request.user.id:
            raise ValidationError({"recipient_id": "Cannot start a conversation with yourself."})
        recipient = get_object_or_404(User, pk=recipient_id, is_active=True)
        module = request.data.get("module", "general")
        if module == "matrimony":
            _check_matrimony_chat_allowed(request.user, recipient)

        context_type = request.data.get("context_type", "")
        context_id = request.data.get("context_id")
        title = request.data.get("title", f"Chat with {recipient.full_name}")

        # Reuse existing 1-to-1 conversation in the same module/context if present
        existing_qs = Conversation.objects.filter(module=module, members__user=request.user).filter(
            members__user=recipient
        )
        if context_type and context_id:
            existing_qs = existing_qs.filter(context_type=context_type, context_id=context_id)
        conversation = existing_qs.first()
        if not conversation:
            conversation = Conversation.objects.create(
                module=module,
                context_type=context_type,
                context_id=context_id or None,
                title=title[:200],
            )
            ConversationMember.objects.create(conversation=conversation, user=request.user)
            ConversationMember.objects.create(conversation=conversation, user=recipient)

        initial_body = request.data.get("body", "").strip()
        if initial_body:
            Message.objects.create(conversation=conversation, sender=request.user, body=initial_body)
            conversation.save(update_fields=["updated_at"])
            notify_user(
                recipient,
                category="message",
                title=f"New message from {request.user.full_name}",
                message=initial_body[:140],
                link=f"/dashboard/messages?conversation={conversation.id}",
            )

        return Response(
            ConversationSerializer(conversation, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class ConversationMessagesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, conversation_id):
        conversation = get_object_or_404(Conversation, pk=conversation_id)
        if not conversation.members.filter(user=request.user).exists():
            raise PermissionDenied("You are not a member of this conversation.")
        conversation.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        ConversationMember.objects.filter(conversation=conversation, user=request.user).update(
            last_read_at=timezone.now()
        )
        messages = conversation.messages.select_related("sender").all()
        return Response(
            {
                "conversation": ConversationSerializer(conversation, context={"request": request}).data,
                "messages": MessageSerializer(messages, many=True).data,
            }
        )


class SendMessageView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        conversation_id = request.data.get("conversation_id")
        body = (request.data.get("body") or "").strip()
        if not conversation_id or not body:
            raise ValidationError("conversation_id and body are required.")
        conversation = get_object_or_404(Conversation, pk=conversation_id)
        if not conversation.members.filter(user=request.user).exists():
            raise PermissionDenied("You are not a member of this conversation.")

        other_members = conversation.members.exclude(user=request.user).select_related("user")
        if conversation.module == "matrimony":
            for m in other_members:
                _check_matrimony_chat_allowed(request.user, m.user)

        msg = Message.objects.create(
            conversation=conversation,
            sender=request.user,
            body=body,
            attachment_url=request.data.get("attachment_url", ""),
        )
        conversation.save(update_fields=["updated_at"])
        for m in other_members:
            notify_user(
                m.user,
                category="message",
                title=f"New message from {request.user.full_name}",
                message=body[:140],
                link=f"/dashboard/messages?conversation={conversation.id}",
            )
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)
