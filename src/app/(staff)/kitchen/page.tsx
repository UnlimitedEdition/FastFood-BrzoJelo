"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem, MenuItem, OrderStatus } from "@/lib/types/database";
import { playNotificationSound } from "@/lib/notifications";
import NotificationPrompt from "@/components/notification-prompt";
import StaffLogin from "@/components/staff-login";
import { getStaffSession, clearStaffSession, type StaffSession } from "@/lib/staff-auth";
import { LogOut } from "lucide-react";

interface OrderWithItems extends Order {
  order_items: (OrderItem & { menu_item: MenuItem })[];
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  nova: "🆕 Nova",
  priprema: "🔥 Priprema",
  gotova: "✅ Gotova",
  recepcija: "🏪 Recepcija",
  otkazana: "❌ Otkazana",
};

const STATUS_FLOW: Partial<Record<OrderStatus, OrderStatus>> = {
  nova: "priprema",
  priprema: "gotova",
  // gotova ostaje — recepcija ili dostavljac preuzimaju
};

const STATUS_COLORS: Record<OrderStatus, string> = {
  nova: "bg-blue-100 border-blue-300",
  priprema: "bg-orange-100 border-orange-300",
  gotova: "bg-green-100 border-green-300",
  recepcija: "bg-purple-100 border-purple-300",
  otkazana: "bg-red-100 border-red-300",
};

export default function KitchenPage() {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const supabase = createClient();

  async function loadOrders() {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_item:menu_items(*))")
      .in("status", ["nova", "priprema", "gotova"])
      .order("created_at", { ascending: true });

    if (data) setOrders(data as unknown as OrderWithItems[]);
    setLoading(false);
  }

  useEffect(() => {
    const session = getStaffSession();
    if (session && session.role === "kitchen") {
      setStaffSession(session);
      setRestaurantId(session.restaurantId);
    }
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    loadOrders();

    const channel = supabase
      .channel("kitchen-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          loadOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Play sound on new order
  useEffect(() => {
    const channel = supabase
      .channel("kitchen-new-order-sound")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        () => {
          playNotificationSound();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function advanceStatus(orderId: string, currentStatus: OrderStatus) {
    const nextStatus = STATUS_FLOW[currentStatus];
    if (!nextStatus) return;

    await supabase
      .from("orders")
      .update({ status: nextStatus })
      .eq("id", orderId);
  }

  async function cancelOrder(orderId: string) {
    if (!confirm("Otkazati narudzbinu?")) return;
    await supabase
      .from("orders")
      .update({ status: "otkazana" })
      .eq("id", orderId);
  }

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" });
  }

  function minutesAgo(dateStr: string) {
    return Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg text-muted">Učitavanje narudžbina...</div>
      </div>
    );
  }

  const grouped = {
    nova: orders.filter((o) => o.status === "nova"),
    priprema: orders.filter((o) => o.status === "priprema"),
    gotova: orders.filter((o) => o.status === "gotova"),
  };

  return (
    <div className="min-h-screen bg-gray-900 p-4 text-white">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">🍳 Kuhinja</h1>
        <div className="flex items-center gap-3">
          {restaurantId && (
            <NotificationPrompt role="kitchen" restaurantId={restaurantId} />
          )}
          <div className="text-sm text-gray-400">
            {orders.length} aktivnih narudžbina
          </div>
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

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {(["nova", "priprema", "gotova"] as const).map((status) => (
          <div key={status}>
            <h2 className="mb-3 text-lg font-semibold">
              {STATUS_LABELS[status]} ({grouped[status].length})
            </h2>
            <div className="space-y-3">
              {grouped[status].map((order) => (
                <div
                  key={order.id}
                  className={`rounded-xl border-2 p-4 ${STATUS_COLORS[status]}`}
                  style={{ color: "#1a1a1a" }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="font-bold">
                      #{order.id.slice(0, 6)}
                      {order.table_number && (
                        <span className="ml-2 text-sm font-normal">
                          Sto {order.table_number}
                        </span>
                      )}
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
                        order.type === "dostava" ? "bg-blue-200 text-blue-800" :
                        order.type === "za_poneti" ? "bg-purple-200 text-purple-800" :
                        "bg-gray-200 text-gray-700"
                      }`}>
                        {order.type === "na_mestu" ? "Na mestu" : order.type === "za_poneti" ? "Za poneti" : "Dostava"}
                      </span>
                    </div>
                    <div className="text-sm">
                      {formatTime(order.created_at)}
                      <span className="ml-1 text-xs opacity-60">
                        ({minutesAgo(order.created_at)} min)
                      </span>
                    </div>
                  </div>

                  <ul className="mb-3 space-y-1">
                    {order.order_items.map((oi) => (
                      <li key={oi.id} className="flex justify-between text-sm">
                        <span>
                          <span className="font-semibold">{oi.quantity}x</span>{" "}
                          {oi.menu_item?.name ?? "—"}
                        </span>
                        {oi.notes && (
                          <span className="text-xs italic opacity-70">
                            {oi.notes}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="mb-3 rounded bg-yellow-200 px-2 py-1 text-xs">
                      📝 {order.notes}
                    </p>
                  )}

                  <div className="flex gap-2">
                    {STATUS_FLOW[order.status] && (
                      <button
                        onClick={() => advanceStatus(order.id, order.status)}
                        className="flex-1 rounded-lg bg-gray-900 py-2 text-sm font-semibold text-white transition hover:bg-gray-800"
                      >
                        → {STATUS_LABELS[STATUS_FLOW[order.status]!]}
                      </button>
                    )}
                    <button
                      onClick={() => cancelOrder(order.id)}
                      className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                      title="Otkazi"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
              {grouped[status].length === 0 && (
                <p className="text-center text-sm text-gray-500">
                  Nema narudžbina
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
