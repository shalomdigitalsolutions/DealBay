from django.urls import path

from apps.messaging.views import (
    ConversationListCreateView,
    ConversationMessagesView,
    SendMessageView,
)

urlpatterns = [
    path("conversations/", ConversationListCreateView.as_view(), name="conversation-list-create"),
    path("conversations/<int:conversation_id>/", ConversationMessagesView.as_view(), name="conversation-detail"),
    path("", SendMessageView.as_view(), name="send-message"),
]
