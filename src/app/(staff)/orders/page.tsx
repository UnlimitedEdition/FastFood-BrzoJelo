"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem, MenuItem, OrderStatus, OrderStatusHistory } from "@/lib/types/database";
import { Clock, Download, Search, XCircle, FileText, QrCode } from "lucide-react";
import { downloadCSV } from "@/lib/csv-export";
import { exportOrdersPDF } from "@/lib/pdf-export";
import { QRCodeSVG } from "qrcode.react";
import NotificationPrompt from "@/components/notification-prompt";
import { playNotificationSound } from "@/lib/notifications";

interface OrderWithItems extends Order {
  order_items: (OrderItem & { menu_item: MenuItem })[];
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  nova: "Nova",
  priprema: "Priprema",
  gotova: "Gotova",
  recepcija: "Recepcija",
  otkazana: "Otkazana",
};

const STATUS_BADGES: Record<OrderStatus, string> = {
  nova: "bg-blue-100 text-blue-700",
  priprema: "bg-orange-100 text-orange-700",
  gotova: "bg-green-100 text-green-700",
  recepcija: "bg-purple-100 text-purple-700",
  otkazana: "bg-red-100 text-red-700",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("BrzoJelo");
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderWithItems | null>(null);
  const [orderHistory, setOrderHistory] = useState<OrderStatusHistory[]>([]);

  const supabase = createClient();

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, name")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) {
        setRestaurantId(restaurant.id);
        setRestaurantName(restaurant.name);
      }
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaurantId) return;
    loadOrders();

    const channel = supabase
      .channel("orders-list")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        () => {
          playNotificationSound();
          loadOrders();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        () => loadOrders()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function loadOrders() {
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_item:menu_items(*))")
      .eq("restaurant_id", restaurantId!)
      .order("created_at", { ascending: false })
      .limit(100);

    if (data) setOrders(data as unknown as OrderWithItems[]);
    setLoading(false);
  }

  async function cancelOrder(orderId: string) {
    if (!confirm("Otkazati ovu narudžbinu?")) return;
    await supabase.from("orders").update({ status: "otkazana" }).eq("id", orderId);
    await loadOrders();
    setSelectedOrder(null);
  }

  const filtered = orders.filter((o) => {
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer_phone?.toLowerCase().includes(q) ||
        o.table_number?.toString().includes(q)
      );
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sve narudžbine</h1>
        {restaurantId && (
          <NotificationPrompt role="orders" restaurantId={restaurantId} />
        )}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pretraži po ID, telefon, sto..."
            className="w-full rounded-lg border border-border py-2 pl-9 pr-4 focus:border-brand focus:outline-none"
          />
        </div>
        <button
          onClick={() => {
            downloadCSV(
              filtered.map((o) => ({
                ID: o.id.slice(0, 8),
                Vreme: new Date(o.created_at).toLocaleString("sr-RS"),
                Tip: o.type === "na_mestu" ? "Na mestu" : o.type === "za_poneti" ? "Za poneti" : "Dostava",
                Sto: o.table_number ?? "—",
                Stavke: o.order_items.map(oi => `${oi.quantity}x ${oi.menu_item?.name}`).join(", "),
                Ukupno: Number(o.total),
                Status: o.status,
                Telefon: o.customer_phone ?? "",
              })),
              `narudzbine-${new Date().toISOString().slice(0, 10)}`
            );
          }}
          className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          <Download size={16} />
          CSV
        </button>
        <button
          onClick={() => {
            exportOrdersPDF(
              restaurantName,
              filtered.map((o) => ({
                id: o.id,
                date: new Date(o.created_at).toLocaleString("sr-RS"),
                type: o.type === "na_mestu" ? "Na mestu" : o.type === "za_poneti" ? "Za poneti" : "Dostava",
                items: o.order_items.map((oi) => `${oi.quantity}x ${oi.menu_item?.name}`).join(", "),
                total: Number(o.total),
                status: STATUS_LABELS[o.status] || o.status,
                phone: o.customer_phone ?? "",
              }))
            );
          }}
          className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          <FileText size={16} />
          PDF
        </button>
        <div className="flex items-center gap-1 rounded-lg border border-border p-1">
          <button
            onClick={() => setStatusFilter("all")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              statusFilter === "all" ? "bg-brand text-white" : "hover:bg-gray-50"
            }`}
          >
            Sve
          </button>
          {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                statusFilter === s ? "bg-brand text-white" : "hover:bg-gray-50"
              }`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Orders table */}
      <div className="overflow-hidden rounded-xl border border-border bg-white">
        <table className="w-full">
          <thead className="border-b border-border bg-gray-50 text-left text-sm text-muted">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Vreme</th>
              <th className="px-4 py-3">Tip</th>
              <th className="px-4 py-3">Sto</th>
              <th className="px-4 py-3">Stavke</th>
              <th className="px-4 py-3">Ukupno</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((order) => (
              <tr
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="cursor-pointer transition hover:bg-gray-50"
              >
                <td className="px-4 py-3 font-mono text-sm">
                  #{order.id.slice(0, 8)}
                </td>
                <td className="px-4 py-3 text-sm">
                  {new Date(order.created_at).toLocaleString("sr-RS", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="px-4 py-3 text-sm">
                  {order.type === "na_mestu"
                    ? "Na mestu"
                    : order.type === "za_poneti"
                    ? "Za poneti"
                    : "Dostava"}
                </td>
                <td className="px-4 py-3 text-sm">
                  {order.table_number ?? "—"}
                </td>
                <td className="px-4 py-3 text-sm">
                  {order.order_items.length} stavki
                </td>
                <td className="px-4 py-3 font-semibold">
                  {Number(order.total).toLocaleString("sr-RS")} RSD
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGES[order.status]}`}
                  >
                    {STATUS_LABELS[order.status]}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-20 text-center text-muted">
                  Nema narudžbina
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Order detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Narudžbina #{selectedOrder.id.slice(0, 8)}
              </h3>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-muted hover:text-gray-800"
              >
                <XCircle size={24} />
              </button>
            </div>

            <div className="mb-4 flex flex-wrap gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 font-semibold ${STATUS_BADGES[selectedOrder.status]}`}>
                {STATUS_LABELS[selectedOrder.status]}
              </span>
              <span className="flex items-center gap-1 text-muted">
                <Clock size={14} />
                {new Date(selectedOrder.created_at).toLocaleString("sr-RS")}
              </span>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted">Tip:</span>{" "}
                {selectedOrder.type === "na_mestu" ? "Na mestu" : selectedOrder.type === "za_poneti" ? "Za poneti" : "Dostava"}
              </div>
              <div>
                <span className="text-muted">Sto:</span>{" "}
                {selectedOrder.table_number ?? "—"}
              </div>
              <div>
                <span className="text-muted">Telefon:</span>{" "}
                {selectedOrder.customer_phone ?? "—"}
              </div>
            </div>

            {selectedOrder.notes && (
              <div className="mb-4 rounded-lg bg-yellow-50 px-3 py-2 text-sm">
                <strong>Napomena:</strong> {selectedOrder.notes}
              </div>
            )}

            <div className="mb-4 space-y-2">
              {selectedOrder.order_items.map((oi) => (
                <div key={oi.id} className="flex justify-between text-sm">
                  <span>
                    <strong>{oi.quantity}x</strong> {oi.menu_item?.name ?? "—"}
                    {oi.notes && (
                      <span className="ml-2 italic text-muted">({oi.notes})</span>
                    )}
                  </span>
                  <span className="font-medium">
                    {(oi.quantity * Number(oi.price)).toLocaleString("sr-RS")} RSD
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-2 font-bold">
                <span>Ukupno</span>
                <span className="text-brand">
                  {Number(selectedOrder.total).toLocaleString("sr-RS")} RSD
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowQR(selectedOrder.id)}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm font-medium hover:bg-gray-50"
              >
                <QrCode size={16} />
                QR Racun
              </button>
              <a
                href={`/receipt/${selectedOrder.id}`}
                target="_blank"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand py-2 text-sm font-medium text-white hover:bg-brand-dark"
              >
                <FileText size={16} />
                Otvori racun
              </a>
            </div>

            {showQR === selectedOrder.id && (
              <div className="mt-3 flex flex-col items-center rounded-xl border border-border bg-gray-50 p-4">
                <QRCodeSVG
                  value={`${typeof window !== "undefined" ? window.location.origin : ""}/receipt/${selectedOrder.id}`}
                  size={180}
                  level="M"
                />
                <p className="mt-2 text-xs text-muted">Skeniraj za prikaz racuna</p>
              </div>
            )}

            {selectedOrder.status !== "otkazana" && selectedOrder.status !== "recepcija" && (
              <button
                onClick={() => cancelOrder(selectedOrder.id)}
                className="mt-2 w-full rounded-lg border-2 border-red-200 py-2 font-medium text-red-600 hover:bg-red-50"
              >
                Otkaži narudžbinu
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
