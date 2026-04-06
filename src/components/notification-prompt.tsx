"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, X } from "lucide-react";
import { subscribeToPush, registerServiceWorker } from "@/lib/notifications";

interface NotificationPromptProps {
  role: "kitchen" | "driver" | "orders" | "customer";
  restaurantId: string;
  meta?: { driver_id?: string; order_id?: string };
}

export default function NotificationPrompt({
  role,
  restaurantId,
  meta,
}: NotificationPromptProps) {
  const [show, setShow] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    registerServiceWorker();

    if (!("Notification" in window)) return;

    if (Notification.permission === "granted") {
      // Already granted — silently subscribe
      subscribeToPush(role, restaurantId, meta).then(setSubscribed);
    } else if (Notification.permission === "default") {
      // Show prompt after short delay
      const timer = setTimeout(() => setShow(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [role, restaurantId, meta]);

  async function handleEnable() {
    const ok = await subscribeToPush(role, restaurantId, meta);
    setSubscribed(ok);
    setShow(false);
  }

  if (dismissed || !show) {
    if (subscribed) {
      return (
        <div className="flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
          <Bell size={12} />
          Obaveštenja aktivna
        </div>
      );
    }
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-sm animate-[slideUp_0.3s_ease-out] rounded-2xl border border-orange-200 bg-white p-4 shadow-xl">
      <button
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
      >
        <X size={18} />
      </button>
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100">
          <Bell size={20} className="text-orange-600" />
        </div>
        <div>
          <p className="font-semibold text-sm">Uključi obaveštenja</p>
          <p className="text-xs text-gray-500">
            {role === "kitchen"
              ? "Budi obavešten o novim narudžbinama"
              : role === "driver"
              ? "Budi obavešten o novim dostavama"
              : role === "customer"
              ? "Prati status svoje narudžbine"
              : "Primaj obaveštenja u realnom vremenu"}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setDismissed(true)}
          className="flex-1 rounded-lg border border-gray-200 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          <BellOff size={14} className="mr-1 inline" />
          Ne sada
        </button>
        <button
          onClick={handleEnable}
          className="flex-1 rounded-lg bg-orange-500 py-2 text-sm font-semibold text-white hover:bg-orange-600"
        >
          <Bell size={14} className="mr-1 inline" />
          Uključi
        </button>
      </div>
    </div>
  );
}
