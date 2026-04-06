"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { DeliveryChatMessage } from "@/lib/types/database";
import { Send } from "lucide-react";

interface DeliveryChatProps {
  deliveryId: string;
  sender: "driver" | "customer";
}

export default function DeliveryChat({ deliveryId, sender }: DeliveryChatProps) {
  const [messages, setMessages] = useState<DeliveryChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  async function loadMessages() {
    const { data } = await supabase
      .from("delivery_chat")
      .select("*")
      .eq("delivery_id", deliveryId)
      .order("created_at", { ascending: true });

    if (data) setMessages(data as DeliveryChatMessage[]);
  }

  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`chat-${deliveryId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "delivery_chat",
          filter: `delivery_id=eq.${deliveryId}`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as DeliveryChatMessage]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    if (!input.trim()) return;
    setSending(true);

    await supabase.from("delivery_chat").insert({
      delivery_id: deliveryId,
      sender,
      message: input.trim(),
    });

    setInput("");
    setSending(false);
  }

  const otherLabel = sender === "driver" ? "Mušterija" : "Vozač";

  return (
    <div className="flex flex-col rounded-xl border border-border bg-white overflow-hidden" style={{ height: 350 }}>
      {/* Header */}
      <div className="border-b border-border bg-gray-50 px-4 py-2 text-sm font-semibold">
        Chat sa {sender === "driver" ? "mušterijom" : "vozačem"}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {messages.length === 0 && (
          <p className="text-center text-sm text-muted py-8">
            Nema poruka. Započnite razgovor.
          </p>
        )}
        {messages.map((msg) => {
          const isMe = msg.sender === sender;
          return (
            <div
              key={msg.id}
              className={`flex ${isMe ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                  isMe
                    ? "bg-brand text-white rounded-br-md"
                    : "bg-gray-100 text-gray-900 rounded-bl-md"
                }`}
              >
                {!isMe && (
                  <div className="mb-0.5 text-xs font-semibold text-muted">
                    {otherLabel}
                  </div>
                )}
                <p>{msg.message}</p>
                <div className={`mt-0.5 text-xs ${isMe ? "text-white/70" : "text-muted"}`}>
                  {new Date(msg.created_at).toLocaleTimeString("sr-RS", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border p-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
          placeholder="Poruka..."
          className="flex-1 rounded-lg border border-border px-3 py-2 text-sm focus:border-brand focus:outline-none"
        />
        <button
          onClick={sendMessage}
          disabled={sending || !input.trim()}
          className="rounded-lg bg-brand px-4 py-2 text-white hover:bg-brand-dark disabled:opacity-50"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
