"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import { LogOut, Truck, DollarSign, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { subscribeToPush, registerServiceWorker } from "@/lib/notifications";
import DriverPanel from "@/components/station/driver-panel";
import DriverEarnings from "@/components/delivery/driver-earnings";

export default function DriverPage() {
  const [driverPhone, setDriverPhone] = useState("");
  const [driverPin, setDriverPin] = useState("");
  const [driverId, setDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState("");
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"deliveries" | "earnings">("deliveries");
  const { showToast } = useToast();

  const supabase = createClient();

  useEffect(() => {
    const saved = localStorage.getItem("brzojelo-driver");
    if (saved) {
      const { id, phone, name, restaurantId: rid } = JSON.parse(saved);
      setDriverId(id);
      setDriverPhone(phone);
      setDriverName(name);
      setRestaurantId(rid);
      setLoggedIn(true);
    }
    setLoading(false);
  }, []);

  async function loginDriver() {
    if (!driverPhone.trim() || !driverPin.trim()) return;

    try {
      const res = await fetch("/api/auth/verify-driver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: driverPhone.trim(), pin: driverPin.trim() }),
      });

      if (!res.ok) {
        showToast("Pogrešan broj ili PIN.", "error");
        return;
      }

      const driver = await res.json();
      setDriverId(driver.id);
      setDriverName(driver.name);
      setRestaurantId(driver.restaurantId);
      setLoggedIn(true);

      localStorage.setItem(
        "brzojelo-driver",
        JSON.stringify({ id: driver.id, phone: driver.phone, name: driver.name, restaurantId: driver.restaurantId })
      );
      registerServiceWorker().then(() => {
        subscribeToPush("driver", driver.restaurantId, { driver_id: driver.id });
      });
    } catch {
      showToast("Greška pri povezivanju sa serverom.", "error");
    }
  }

  function logout() {
    localStorage.removeItem("brzojelo-driver");
    setLoggedIn(false);
    setDriverId(null);
    setDriverName("");
    setRestaurantId(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-lg text-gray-400">Učitavanje...</div>
      </div>
    );
  }

  // Login screen
  if (!loggedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">
        <div className="w-full max-w-sm space-y-6 rounded-2xl bg-gray-800 p-8 text-center">
          <div className="text-5xl">🛵</div>
          <h1 className="text-2xl font-bold text-white">BrzoJelo Dostava</h1>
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
            onKeyDown={(e) => e.key === "Enter" && loginDriver()}
          />
          <button
            onClick={loginDriver}
            className="w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600"
          >
            Prijavi se
          </button>
        </div>
      </div>
    );
  }

  // Driver app
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="flex items-center justify-between border-b border-gray-700 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/menu" className="rounded-lg p-2 text-gray-500 hover:bg-gray-800 hover:text-white" title="Nazad">
            <ArrowLeft size={18} />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 font-bold text-lg">
            {driverName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold">{driverName}</p>
            <p className="text-xs text-gray-400">{driverPhone}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
        >
          <LogOut size={20} />
        </button>
      </header>

      {/* Tab bar */}
      <div className="flex border-b border-gray-700">
        <button
          onClick={() => setActiveTab("deliveries")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold ${
            activeTab === "deliveries" ? "border-b-2 border-orange-500 text-white" : "text-gray-500"
          }`}
        >
          <Truck size={16} /> Dostave
        </button>
        <button
          onClick={() => setActiveTab("earnings")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold ${
            activeTab === "earnings" ? "border-b-2 border-orange-500 text-white" : "text-gray-500"
          }`}
        >
          <DollarSign size={16} /> Zarada
        </button>
      </div>

      {activeTab === "deliveries" && restaurantId && driverId && (
        <DriverPanel restaurantId={restaurantId} driverId={driverId} enableGps={true} />
      )}
      {activeTab === "earnings" && driverId && (
        <DriverEarnings driverId={driverId} />
      )}
    </div>
  );
}
