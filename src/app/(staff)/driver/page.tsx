"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import type { Delivery, Order, OrderItem, MenuItem, DeliveryStatus } from "@/lib/types/database";
import { MapPin, Phone, Navigation, Check, Truck, LogOut, Bell, Clock } from "lucide-react";
import { playNotificationSound, subscribeToPush, registerServiceWorker } from "@/lib/notifications";
import { QRCodeSVG } from "qrcode.react";

interface DeliveryWithOrder extends Delivery {
  order: Order & {
    order_items: (OrderItem & { menu_item: MenuItem })[];
  };
}

// Flow AFTER driver picks up from kitchen (order must be "gotova" first)
const STATUS_FLOW: Record<string, { next: DeliveryStatus; label: string; icon: typeof Truck }> = {
  preuzeta: { next: "na_putu", label: "Krenuo sam", icon: Navigation },
  na_putu: { next: "dostavljena", label: "Dostavljeno!", icon: Check },
};

const STATUS_COLORS: Record<DeliveryStatus, string> = {
  ceka: "bg-yellow-50 border-yellow-300",
  preuzeta: "bg-blue-50 border-blue-300",
  na_putu: "bg-orange-50 border-orange-300",
  dostavljena: "bg-green-50 border-green-300",
};

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  ceka: "Ceka da kuhinja zavrsi",
  preuzeta: "Preuzeto iz kuhinje",
  na_putu: "Na putu do musterije",
  dostavljena: "Dostavljeno",
};

const BUTTON_COLORS: Record<string, string> = {
  ceka: "bg-yellow-500 hover:bg-yellow-600",
  preuzeta: "bg-blue-600 hover:bg-blue-700",
  na_putu: "bg-green-600 hover:bg-green-700",
};

export default function DriverPage() {
  const [driverPhone, setDriverPhone] = useState("");
  const [driverPin, setDriverPin] = useState("");
  const [driverId, setDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState("");
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const { showToast } = useToast();

  const [myDeliveries, setMyDeliveries] = useState<DeliveryWithOrder[]>([]);
  const [available, setAvailable] = useState<DeliveryWithOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [completedOrder, setCompletedOrder] = useState<{ orderId: string; total: number } | null>(null);
  const geoWatchRef = useRef<number | null>(null);

  const supabase = createClient();

  // Persistent login
  useEffect(() => {
    const saved = localStorage.getItem("brzojelo-driver");
    if (saved) {
      const { id, phone, name, restaurantId: rid } = JSON.parse(saved);
      setDriverId(id);
      setDriverPhone(phone);
      setDriverName(name);
      setRestaurantId(rid);
      setLoggedIn(true);
    } else {
      setLoading(false);
    }
  }, []);

  async function loginDriver() {
    if (!driverPhone.trim()) return;
    if (!driverPin.trim()) return;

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
        JSON.stringify({
          id: driver.id,
          phone: driver.phone,
          name: driver.name,
          restaurantId: driver.restaurantId,
        })
      );
      // Register for push notifications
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
    if (geoWatchRef.current !== null) {
      navigator.geolocation.clearWatch(geoWatchRef.current);
    }
  }

  const loadDeliveries = useCallback(async () => {
    if (!driverId) return;

    const [{ data: mine }, { data: unassigned }] = await Promise.all([
      supabase
        .from("deliveries")
        .select("*, order:orders(*, order_items(*, menu_item:menu_items(*)))")
        .eq("driver_id", driverId)
        .in("status", ["ceka", "preuzeta", "na_putu"])
        .order("created_at"),
      supabase
        .from("deliveries")
        .select("*, order:orders(*, order_items(*, menu_item:menu_items(*)))")
        .is("driver_id", null)
        .eq("status", "ceka")
        .order("created_at"),
    ]);

    if (mine) setMyDeliveries(mine as unknown as DeliveryWithOrder[]);
    if (unassigned) setAvailable(unassigned as unknown as DeliveryWithOrder[]);
    setLoading(false);
  }, [driverId, supabase]);

  // Load deliveries & subscribe to realtime
  useEffect(() => {
    if (!driverId) return;
    loadDeliveries();

    const channel = supabase
      .channel("driver-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "deliveries" },
        () => {
          playNotificationSound();
          loadDeliveries();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "deliveries" },
        () => loadDeliveries()
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        () => {
          // Refresh when kitchen changes order status (e.g. nova → gotova)
          playNotificationSound();
          loadDeliveries();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [driverId, loadDeliveries, supabase]);

  // GPS tracking
  useEffect(() => {
    if (!driverId || !loggedIn) return;

    if ("geolocation" in navigator) {
      geoWatchRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const active = myDeliveries.find((d) => d.status === "na_putu");
          if (active) {
            await supabase
              .from("deliveries")
              .update({ lat: pos.coords.latitude, lng: pos.coords.longitude })
              .eq("id", active.id);
          }
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 10000 }
      );
    }

    return () => {
      if (geoWatchRef.current !== null) {
        navigator.geolocation.clearWatch(geoWatchRef.current);
      }
    };
  }, [driverId, loggedIn, myDeliveries, supabase]);

  // Driver claims the delivery (reserves it), but does NOT pick up yet
  async function claimDelivery(deliveryId: string) {
    if (!driverId) return;
    await supabase
      .from("deliveries")
      .update({ driver_id: driverId })
      .eq("id", deliveryId);
    await loadDeliveries();
  }

  // Driver picks up from kitchen — only allowed when order is "gotova"
  async function pickupFromKitchen(deliveryId: string) {
    await supabase
      .from("deliveries")
      .update({ status: "preuzeta" })
      .eq("id", deliveryId);
    await loadDeliveries();
  }

  async function advanceStatus(deliveryId: string, current: DeliveryStatus) {
    const flow = STATUS_FLOW[current];
    if (!flow) return;

    await supabase
      .from("deliveries")
      .update({ status: flow.next })
      .eq("id", deliveryId);

    // If delivered, update order status and show receipt
    if (flow.next === "dostavljena") {
      const delivery = myDeliveries.find((d) => d.id === deliveryId);
      if (delivery) {
        await supabase
          .from("orders")
          .update({ status: "recepcija" })
          .eq("id", delivery.order_id);
        setCompletedOrder({
          orderId: delivery.order_id,
          total: Number(delivery.order?.total ?? 0),
        });
      }
    }

    await loadDeliveries();
  }

  // ==================== LOGIN SCREEN ====================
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

  // ==================== DRIVER APP ====================
  const activeDelivery = myDeliveries.find(
    (d) => d.status === "preuzeta" || d.status === "na_putu"
  );

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-gray-700 px-4 py-3">
        <div className="flex items-center gap-3">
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

      {/* Completed delivery — QR receipt modal */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center">
            <div className="text-4xl mb-3">✅</div>
            <h2 className="text-xl font-bold text-gray-900">Dostavljeno!</h2>
            <p className="mt-2 text-gray-600">Za naplatu:</p>
            <p className="text-3xl font-bold text-brand mt-1">
              {completedOrder.total.toLocaleString("sr-RS")} RSD
            </p>
            <div className="mt-4 flex justify-center">
              <QRCodeSVG
                value={`${typeof window !== "undefined" ? window.location.origin : ""}/receipt/${completedOrder.orderId}`}
                size={200}
                level="M"
              />
            </div>
            <p className="mt-2 text-xs text-gray-500">Musterija skenira za racun</p>
            <a
              href={`/receipt/${completedOrder.orderId}`}
              target="_blank"
              className="mt-4 block rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark"
            >
              Otvori racun
            </a>
            <button
              onClick={() => setCompletedOrder(null)}
              className="mt-2 w-full rounded-xl border border-gray-300 py-3 font-medium text-gray-600 hover:bg-gray-50"
            >
              Zatvori
            </button>
          </div>
        </div>
      )}

      <div className="px-4 py-4 space-y-4">
        {/* Active delivery — big prominent card */}
        {activeDelivery && (
          <div
            className={`rounded-2xl border-2 p-5 ${STATUS_COLORS[activeDelivery.status]}`}
            style={{ color: "#1a1a1a" }}
          >
            <div className="mb-2 text-xs font-bold uppercase tracking-wide opacity-70">
              {STATUS_LABELS[activeDelivery.status]}
            </div>

            <div className="mb-3 flex items-start gap-2">
              <MapPin size={20} className="mt-0.5 shrink-0 text-orange-600" />
              <span className="text-lg font-bold">{activeDelivery.address}</span>
            </div>

            {activeDelivery.order?.customer_phone && (
              <a
                href={`tel:${activeDelivery.order.customer_phone}`}
                className="mb-3 inline-flex items-center gap-2 rounded-lg bg-white/70 px-4 py-2 font-medium"
              >
                <Phone size={16} />
                {activeDelivery.order.customer_phone}
              </a>
            )}

            <div className="mb-4 rounded-xl bg-white/50 p-3">
              {activeDelivery.order?.order_items?.map((oi) => (
                <div key={oi.id} className="flex justify-between text-sm">
                  <span>{oi.quantity}x {oi.menu_item?.name}</span>
                </div>
              ))}
              <div className="mt-2 border-t pt-2 text-sm font-bold">
                {Number(activeDelivery.order?.total ?? 0).toLocaleString("sr-RS")} RSD
              </div>
            </div>

            {STATUS_FLOW[activeDelivery.status] && (
              <button
                onClick={() => advanceStatus(activeDelivery.id, activeDelivery.status)}
                className={`flex w-full items-center justify-center gap-3 rounded-xl py-4 text-lg font-bold text-white ${
                  BUTTON_COLORS[activeDelivery.status]
                }`}
              >
                {(() => {
                  const Icon = STATUS_FLOW[activeDelivery.status].icon;
                  return <Icon size={24} />;
                })()}
                {STATUS_FLOW[activeDelivery.status].label}
              </button>
            )}
          </div>
        )}

        {/* Available deliveries */}
        {!activeDelivery && available.length > 0 && (
          <>
            <div className="flex items-center gap-2 text-orange-400">
              <Bell size={18} />
              <span className="font-semibold">
                {available.length} {available.length === 1 ? "nova dostava" : "novih dostava"}
              </span>
            </div>
            {available.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-gray-700 bg-gray-800 p-4"
              >
                <div className="mb-2 flex items-start gap-2">
                  <MapPin size={18} className="mt-0.5 text-orange-400" />
                  <span className="font-semibold">{d.address}</span>
                </div>
                <div className="mb-3 text-sm text-gray-400">
                  {d.order?.order_items?.length ?? 0} stavki —{" "}
                  {Number(d.order?.total ?? 0).toLocaleString("sr-RS")} RSD
                </div>
                <button
                  onClick={() => claimDelivery(d.id)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 font-bold text-white hover:bg-orange-600"
                >
                  <Truck size={20} />
                  Prijavljujem se za dostavu
                </button>
              </div>
            ))}
          </>
        )}

        {/* My claimed deliveries — waiting for kitchen */}
        {myDeliveries.filter((d) => d.status === "ceka").length > 0 && (
          <>
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mt-4">
              Moje dostave — cekaju kuhinju
            </h3>
            {myDeliveries
              .filter((d) => d.status === "ceka")
              .map((d) => {
                const orderReady = d.order?.status === "gotova";
                return (
                  <div
                    key={d.id}
                    className={`rounded-xl border p-4 ${
                      orderReady
                        ? "border-green-500 bg-green-900/20"
                        : "border-gray-700 bg-gray-800"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin size={16} className={orderReady ? "text-green-400" : "text-yellow-400"} />
                      <span className="font-medium">{d.address}</span>
                    </div>
                    <div className="mb-3 text-sm text-gray-400">
                      {d.order?.order_items?.map((oi) => `${oi.quantity}x ${oi.menu_item?.name}`).join(", ")}
                    </div>
                    <div className="mb-3 text-sm font-semibold">
                      {Number(d.order?.total ?? 0).toLocaleString("sr-RS")} RSD
                    </div>
                    {orderReady ? (
                      <button
                        onClick={() => pickupFromKitchen(d.id)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700"
                      >
                        <Check size={20} />
                        Preuzeo sam iz kuhinje
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-2 rounded-lg bg-gray-700 py-3 text-sm text-gray-400">
                        <Clock size={16} className="animate-pulse" />
                        Kuhinja priprema...
                        <span className="text-xs">
                          ({d.order?.status === "nova" ? "Nova" : d.order?.status === "priprema" ? "U pripremi" : d.order?.status})
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
          </>
        )}

        {/* Empty state */}
        {!activeDelivery && available.length === 0 && myDeliveries.length === 0 && (
          <div className="py-20 text-center">
            <div className="text-5xl mb-4">🛵</div>
            <h3 className="text-lg font-semibold text-gray-300">Nema dostava</h3>
            <p className="text-sm text-gray-500 mt-1">
              Nove dostave se pojavljuju automatski.
              <br />
              Dobićeš obaveštenje.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
