"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem, MenuItem } from "@/lib/types/database";
import { CheckCircle, Bell, Truck, LogOut } from "lucide-react";
import { playNotificationSound } from "@/lib/notifications";
import StaffLogin from "@/components/staff-login";
import { getStaffSession, clearStaffSession, type StaffSession } from "@/lib/staff-auth";

interface OrderWithItems extends Order {
  order_items: (OrderItem & { menu_item: MenuItem })[];
}

export default function PickupPage() {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [manualLogout, setManualLogout] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    // Don't auto-login if user just manually logged out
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

    // Check if there was a previous logout in this browser tab
    if (sessionStorage.getItem("brzojelo-reception-logout")) {
      setAuthChecked(true);
      return;
    }

    // Also try admin auth as fallback (admin can access reception too)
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

  async function loadOrders() {
    if (!restaurantId) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_item:menu_items(*))")
      .eq("restaurant_id", restaurantId)
      .in("status", ["gotova"])
      .order("created_at", { ascending: true });

    if (data) setOrders(data as unknown as OrderWithItems[]);
    setLoading(false);
  }

  useEffect(() => {
    if (!restaurantId) return;
    loadOrders();

    const channel = supabase
      .channel("pickup-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          // Play sound when order becomes "gotova"
          if (
            payload.eventType === "UPDATE" &&
            (payload.new as Order).status === "gotova"
          ) {
            playNotificationSound();
          }
          loadOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function markPickedUpByCustomer(orderId: string) {
    if (!confirm("Predato musteriji?")) return;
    await supabase
      .from("orders")
      .update({ status: "recepcija" })
      .eq("id", orderId);
    await loadOrders();
  }

  async function markHandedToDriver(orderId: string) {
    if (!confirm("Predato vozacu?")) return;
    // Update delivery status to "preuzeta" — driver continues flow from here
    await supabase
      .from("deliveries")
      .update({ status: "preuzeta" })
      .eq("order_id", orderId);
    // Order stays "gotova" — driver will set "recepcija" when delivered
    await loadOrders();
  }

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

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Preuzimanje narudžbina</h1>
          <p className="mt-1 text-sm text-muted">
            Narudžbine spremne za predaju mušteriji
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full bg-green-100 px-4 py-2 text-green-700">
            <Bell size={16} />
            <span className="font-semibold">{orders.length}</span>
            <span className="text-sm">čeka</span>
          </div>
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
      </div>

      {orders.length === 0 ? (
        <div className="py-20 text-center">
          <div className="text-5xl mb-3">✅</div>
          <h3 className="text-lg font-semibold">Sve je predato!</h3>
          <p className="text-muted text-sm mt-1">
            Kad kuhinja završi narudžbinu, pojaviće se ovde automatski.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-xl border-2 border-green-300 bg-green-50 p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <span className="text-lg font-bold">
                    #{order.id.slice(0, 6)}
                  </span>
                  {order.table_number && (
                    <span className="ml-3 rounded-full bg-white px-3 py-1 text-sm font-semibold">
                      Sto {order.table_number}
                    </span>
                  )}
                  <span className="ml-3 rounded-full bg-green-200 px-3 py-1 text-xs font-semibold text-green-800 uppercase">
                    {order.type === "na_mestu"
                      ? "Na mestu"
                      : order.type === "za_poneti"
                      ? "Za poneti"
                      : "Dostava"}
                  </span>
                </div>
                <span className="text-sm text-muted">
                  {new Date(order.created_at).toLocaleTimeString("sr-RS", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              <ul className="mb-3 space-y-1">
                {order.order_items.map((oi) => (
                  <li key={oi.id} className="flex justify-between text-sm">
                    <span>
                      <span className="font-semibold">{oi.quantity}x</span>{" "}
                      {oi.menu_item?.name ?? "—"}
                    </span>
                    {oi.notes && (
                      <span className="text-xs italic text-muted">
                        {oi.notes}
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              {order.customer_phone && (
                <p className="mb-3 text-sm text-muted">
                  Tel: {order.customer_phone}
                </p>
              )}

              {order.notes && (
                <p className="mb-3 rounded bg-yellow-100 px-3 py-1 text-sm">
                  📝 {order.notes}
                </p>
              )}

              <div className="flex items-center justify-between">
                <span className="text-lg font-bold text-green-700">
                  {Number(order.total).toLocaleString("sr-RS")} RSD
                </span>
                {order.type === "dostava" ? (
                  <button
                    onClick={() => markHandedToDriver(order.id)}
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Truck size={18} />
                    Predato vozacu
                  </button>
                ) : (
                  <button
                    onClick={() => markPickedUpByCustomer(order.id)}
                    className="flex items-center gap-2 rounded-xl bg-green-600 px-6 py-3 font-semibold text-white transition hover:bg-green-700"
                  >
                    <CheckCircle size={20} />
                    Predato musteriji
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
