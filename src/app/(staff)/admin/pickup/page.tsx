"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogOut, ArrowLeft } from "lucide-react";
import Link from "next/link";
import StaffLogin from "@/components/staff-login";
import { getStaffSession, clearStaffSession, type StaffSession } from "@/lib/staff-auth";
import PickupPanel from "@/components/station/pickup-panel";

export default function PickupPage() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [manualLogout, setManualLogout] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    if (manualLogout) {
      setAuthChecked(true);
      return;
    }

    const session = getStaffSession();
    if (session && session.role === "reception") {
      setStaffSession(session);
      setRestaurantId(session.restaurantId);
      setAuthChecked(true);
      return;
    }

    if (sessionStorage.getItem("brzojelo-reception-logout")) {
      setAuthChecked(true);
      return;
    }

    async function tryAdmin() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: restaurant } = await supabase
          .from("restaurants")
          .select("id")
          .eq("owner_id", user.id)
          .single();
        if (restaurant) {
          setRestaurantId(restaurant.id);
          setStaffSession({ id: user.id, name: "Admin", role: "reception", restaurantId: restaurant.id });
        }
      }
      setAuthChecked(true);
    }
    tryAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualLogout]);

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
        role="reception"
        title="Recepcija"
        emoji="🏪"
        onLogin={(session) => {
          sessionStorage.removeItem("brzojelo-reception-logout");
          setManualLogout(false);
          setStaffSession(session);
          setRestaurantId(session.restaurantId);
        }}
      />
    );
  }

  return (
    <div>
      <div className="mx-auto max-w-3xl px-4">
        <header className="flex items-center justify-between border-b border-border py-3">
          <div className="flex items-center gap-3">
            <Link href="/admin/menu" className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" title="Nazad na upravljanje">
              <ArrowLeft size={20} />
            </Link>
            <h1 className="text-lg font-bold">🏪 Recepcija</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted">{staffSession.name}</span>
            <button
              onClick={() => {
                clearStaffSession();
                sessionStorage.setItem("brzojelo-reception-logout", "1");
                setManualLogout(true);
                setStaffSession(null);
                setRestaurantId(null);
              }}
              className="rounded-lg p-2 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              title="Odjava"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>
      </div>
      {restaurantId && <PickupPanel restaurantId={restaurantId} />}
    </div>
  );
}
