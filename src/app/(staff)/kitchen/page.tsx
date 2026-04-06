"use client";

import { useEffect, useState } from "react";
import { getStaffSession, clearStaffSession, type StaffSession } from "@/lib/staff-auth";
import { LogOut, ArrowLeft } from "lucide-react";
import Link from "next/link";
import NotificationPrompt from "@/components/notification-prompt";
import StaffLogin from "@/components/staff-login";
import KitchenPanel from "@/components/station/kitchen-panel";

export default function KitchenPage() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const session = getStaffSession();
    if (session && session.role === "kitchen") {
      setStaffSession(session);
      setRestaurantId(session.restaurantId);
    }
    setAuthChecked(true);
  }, []);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-lg text-gray-400">Učitavanje...</div>
      </div>
    );
  }

  if (!staffSession) {
    return (
      <StaffLogin
        role="kitchen"
        title="Kuhinja"
        emoji="🍳"
        onLogin={(session) => {
          setStaffSession(session);
          setRestaurantId(session.restaurantId);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <header className="flex items-center justify-between border-b border-gray-700 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/menu" className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white" title="Nazad na upravljanje">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-xl font-bold text-white">🍳 Kuhinja</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">{staffSession.name}</span>
          {restaurantId && (
            <NotificationPrompt role="kitchen" restaurantId={restaurantId} />
          )}
          <button
            onClick={() => {
              clearStaffSession();
              setStaffSession(null);
              setRestaurantId(null);
            }}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
            title="Odjava"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>
      {restaurantId && <KitchenPanel restaurantId={restaurantId} />}
    </div>
  );
}
