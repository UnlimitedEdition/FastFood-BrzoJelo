"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem, MenuItem, OrderStatus } from "@/lib/types/database";
import { playNotificationSound } from "@/lib/notifications";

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
};

const STATUS_COLORS: Record<OrderStatus, string> = {
  nova: "bg-blue-100 border-blue-300",
  priprema: "bg-orange-100 border-orange-300",
  gotova: "bg-green-100 border-green-300",
  recepcija: "bg-purple-100 border-purple-300",
  otkazana: "bg-red-100 border-red-300",
};

interface KitchenPanelProps {
  restaurantId: string;
}

export default function KitchenPanel({ restaurantId }: KitchenPanelProps) {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  async function loadOrders() {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_item:menu_items(*))")
      .eq("restaurant_id", restaurantId)
      .in("status", ["nova", "priprema", "gotova"])
      .order("created_at", { ascending: true });

    if (data) setOrders(data as unknown as OrderWithItems[]);
    setLoading(false);
  }

  useEffect(() => {
    loadOrders();

    const channel = supabase
      .channel(`kitchen-orders-${restaurantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => loadOrders()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  useEffect(() => {
    const channel = supabase
      .channel(`kitchen-sound-${restaurantId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        () => playNotificationSound()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function advanceStatus(orderId: string, currentStatus: OrderStatus) {
    const nextStatus = STATUS_FLOW[currentStatus];
    if (!nextStatus) return;
    await supabase.from("orders").update({ status: nextStatus }).eq("id", orderId);
  }

  async function cancelOrder(orderId: string) {
    if (!confirm("Otkazati narudzbinu?")) return;
    await supabase.from("orders").update({ status: "otkazana" }).eq("id", orderId);
  }

  function formatTime(dateStr: string) {
    return new Date(dateStr).toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" });
  }

  function minutesAgo(dateStr: string) {
    return Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-lg text-gray-400">Učitavanje narudžbina...</div>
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
      <div className="mb-4 text-sm text-gray-400">
        {orders.length} aktivnih narudžbina
      </div>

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
                          <span className="text-xs italic opacity-70">{oi.notes}</span>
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
                <p className="text-center text-sm text-gray-500">Nema narudžbina</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
