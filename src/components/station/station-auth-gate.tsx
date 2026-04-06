"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { StationAuth } from "@/lib/types/database";
import StaffLogin from "@/components/staff-login";
import { getStaffSession, verifyStaffPin, saveStaffSession, type StaffSession } from "@/lib/staff-auth";

interface StationAuthGateProps {
  auth: StationAuth;
  children: (restaurantId: string, restaurantName: string) => React.ReactNode;
}

export default function StationAuthGate({ auth, children }: StationAuthGateProps) {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("BrzoJelo");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Driver login state
  const [driverPhone, setDriverPhone] = useState("");
  const [driverPin, setDriverPin] = useState("");
  const [driverError, setDriverError] = useState("");
  const [driverChecking, setDriverChecking] = useState(false);

  const supabase = createClient();

  // Fetch restaurant name by ID
  async function fetchRestaurantName(id: string) {
    const { data } = await supabase
      .from("restaurants")
      .select("name")
      .eq("id", id)
      .single();
    if (data) setRestaurantName(data.name);
  }

  useEffect(() => {
    async function checkAuth() {
      // Try admin auth for admin and any_pin types
      if (auth === "admin" || auth === "any_pin") {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: restaurant } = await supabase
            .from("restaurants")
            .select("id, name")
            .eq("owner_id", user.id)
            .single();
          if (restaurant) {
            setRestaurantId(restaurant.id);
            setRestaurantName(restaurant.name);
            setAuthenticated(true);
            setLoading(false);
            return;
          }
        }
        if (auth === "admin") {
          window.location.href = "/admin/login";
          return;
        }
      }

      // Try PIN auth for pin-based types
      if (auth === "pin_kitchen" || auth === "pin_reception" || auth === "any_pin") {
        const session = getStaffSession();
        if (session) {
          const roleMatch =
            auth === "any_pin" ||
            (auth === "pin_kitchen" && session.role === "kitchen") ||
            (auth === "pin_reception" && session.role === "reception");

          if (roleMatch) {
            setRestaurantId(session.restaurantId);
            await fetchRestaurantName(session.restaurantId);
            setAuthenticated(true);
            setLoading(false);
            return;
          }
        }
      }

      // Try driver persistent login
      if (auth === "pin_driver") {
        const saved = localStorage.getItem("brzojelo-driver");
        if (saved) {
          try {
            const { id, restaurantId: rid } = JSON.parse(saved);
            if (id && rid) {
              setRestaurantId(rid);
              await fetchRestaurantName(rid);
              setAuthenticated(true);
              setLoading(false);
              return;
            }
          } catch { /* ignore */ }
        }
      }

      setLoading(false);
    }

    checkAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  // PIN login handler - works for kitchen, reception, and any_pin
  function handlePinLogin(session: StaffSession) {
    setRestaurantId(session.restaurantId);
    fetchRestaurantName(session.restaurantId);
    setAuthenticated(true);
  }

  // any_pin login handler - tries kitchen first, then reception
  async function handleAnyPinLogin(pin: string): Promise<StaffSession | null> {
    let session = await verifyStaffPin(pin, "kitchen");
    if (!session) {
      session = await verifyStaffPin(pin, "reception");
    }
    if (session) {
      saveStaffSession(session);
    }
    return session;
  }

  // Driver login handler
  async function handleDriverLogin() {
    if (!driverPhone.trim() || !driverPin.trim()) return;
    setDriverChecking(true);
    setDriverError("");

    try {
      const res = await fetch("/api/auth/verify-driver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: driverPhone.trim(), pin: driverPin.trim() }),
      });

      if (!res.ok) {
        setDriverError("Pogrešan broj ili PIN.");
        setDriverChecking(false);
        return;
      }

      const driver = await res.json();
      localStorage.setItem(
        "brzojelo-driver",
        JSON.stringify({ id: driver.id, phone: driver.phone, name: driver.name, restaurantId: driver.restaurantId })
      );
      setRestaurantId(driver.restaurantId);
      await fetchRestaurantName(driver.restaurantId);
      setAuthenticated(true);
    } catch {
      setDriverError("Greška pri povezivanju sa serverom.");
    }
    setDriverChecking(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-lg text-gray-400">Učitavanje...</div>
      </div>
    );
  }

  if (!authenticated) {
    if (auth === "pin_kitchen") {
      return <StaffLogin role="kitchen" title="Kuhinja" emoji="🍳" onLogin={handlePinLogin} />;
    }
    if (auth === "pin_reception") {
      return <StaffLogin role="reception" title="Recepcija" emoji="🏪" onLogin={handlePinLogin} />;
    }
    if (auth === "any_pin") {
      // Custom login that tries both roles
      return (
        <AnyPinLogin
          onLogin={handleAnyPinLogin}
          onSuccess={handlePinLogin}
        />
      );
    }
    if (auth === "pin_driver") {
      return (
        <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">
          <div className="w-full max-w-sm space-y-6 rounded-2xl bg-gray-800 p-8 text-center">
            <div className="text-5xl">🛵</div>
            <h1 className="text-2xl font-bold text-white">Dostava</h1>
            <p className="text-sm text-gray-400">Uloguj se sa brojem i PIN-om</p>
            <input
              type="tel"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="Broj telefona"
              autoComplete="tel"
              className="w-full rounded-xl bg-gray-700 px-4 py-3 text-center text-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <input
              type="password"
              inputMode="numeric"
              value={driverPin}
              onChange={(e) => setDriverPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="PIN"
              autoComplete="current-password"
              className="w-full rounded-xl bg-gray-700 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
              onKeyDown={(e) => e.key === "Enter" && handleDriverLogin()}
            />
            {driverError && <p className="text-sm text-red-400">{driverError}</p>}
            <button
              onClick={handleDriverLogin}
              disabled={driverChecking}
              className="w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {driverChecking ? "Provera..." : "Prijavi se"}
            </button>
          </div>
        </div>
      );
    }

    window.location.href = "/admin/login";
    return null;
  }

  if (!restaurantId) return null;
  return <>{children(restaurantId, restaurantName)}</>;
}

// Separate component for any_pin login to handle its own state
function AnyPinLogin({
  onLogin,
  onSuccess,
}: {
  onLogin: (pin: string) => Promise<StaffSession | null>;
  onSuccess: (session: StaffSession) => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function handleSubmit() {
    if (pin.length < 4) {
      setError("PIN mora imati najmanje 4 cifre");
      return;
    }
    setChecking(true);
    setError("");

    const session = await onLogin(pin);
    if (!session) {
      setError("Pogrešan PIN");
      setChecking(false);
      return;
    }
    onSuccess(session);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl bg-gray-800 p-8 text-center">
        <div className="text-5xl">🏢</div>
        <h1 className="text-2xl font-bold text-white">Stanica</h1>
        <p className="text-sm text-gray-400">Unesite PIN za pristup</p>
        <input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
            setError("");
          }}
          placeholder="PIN"
          autoComplete="current-password"
          className="w-full rounded-xl bg-gray-700 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          autoFocus
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          onClick={handleSubmit}
          disabled={checking || pin.length < 4}
          className="w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600 disabled:opacity-50"
        >
          {checking ? "Provera..." : "Pristupi"}
        </button>
      </div>
    </div>
  );
}
