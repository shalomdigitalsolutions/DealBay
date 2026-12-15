"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface Conversation {
  id: number;
  module: string;
  title: string;
  participants: { user_id: number; full_name: string }[];
  last_message?: { body: string; sender_name: string };
  unread_count: number;
}

interface MessageItem {
  id: number;
  sender: number;
  sender_name: string;
  body: string;
  created_at: string;
}

export default function DashboardMessagesPage() {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState<number | null>(null);
  const [body, setBody] = useState("");

  const { data: convs, refetch: refetchConvs } = useQuery({
    queryKey: ["my-conversations"],
    queryFn: () => api.get<{ results: Conversation[] }>("/messages/conversations/"),
  });

  const { data: thread, refetch: refetchThread } = useQuery({
    queryKey: ["conversation-thread", activeId],
    queryFn: () => api.get<{ conversation: Conversation; messages: MessageItem[] }>(`/messages/conversations/${activeId}/`),
    enabled: Boolean(activeId),
  });

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !body.trim()) return;
    await api.post("/messages/", { conversation_id: activeId, body });
    setBody("");
    refetchThread();
    refetchConvs();
  };

  return (
    <div className="dealbay-card grid min-h-[460px] grid-cols-1 overflow-hidden md:grid-cols-12">
      <div className="border-b border-slate-200 p-4 md:col-span-4 md:border-b-0 md:border-r">
        <h1 className="text-lg font-bold text-[#123B63]">Messages</h1>
        <div className="mt-3 space-y-2">
          {convs?.results?.length ? (
            convs.results.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`w-full rounded-xl p-3 text-left text-sm transition ${
                  activeId === c.id ? "bg-[#EAF3FC] text-[#123B63]" : "hover:bg-slate-50"
                }`}
              >
                <p className="font-bold">{c.title}</p>
                <p className="truncate text-xs text-slate-500">{c.last_message?.body || "No messages yet"}</p>
              </button>
            ))
          ) : (
            <p className="text-xs text-slate-500">No conversations yet.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between p-4 md:col-span-8">
        {!activeId ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            Select a conversation to view messages.
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-2">
              {thread?.messages?.map((m) => {
                const mine = m.sender === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-md rounded-2xl px-4 py-2.5 text-sm ${
                        mine ? "bg-[#1769AA] text-white" : "bg-slate-100 text-slate-900"
                      }`}
                    >
                      <p className="text-[10px] opacity-75">{m.sender_name}</p>
                      <p>{m.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={sendMessage} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
              <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type a message..." className="dealbay-input" />
              <button type="submit" className="dealbay-btn-primary shrink-0 px-4">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
