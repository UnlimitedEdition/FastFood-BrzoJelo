"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { downloadReceipt } from "@/lib/receipt-pdf";
import { Download, Printer } from "lucide-react";

interface ReceiptOrder {
  id: string;
  created_at: string;
  type: string;
  table_number: number | null;
  customer_phone: string | null;
  notes: string | null;
  status: string;
  total: number;
  restaurant: {
    name: string;
    address: string;
    phone: string;
  };
  order_items: {
    id: string;
    quantity: number;
    price: number;
    notes: string | null;
    menu_item: { name: string };
  }[];
}

interface DeliveryInfo {
  address: string;
  status: string;
  driver_name: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  na_mestu: "Na mestu",
  za_poneti: "Za poneti",
  dostava: "Dostava",
};

const STATUS_LABELS: Record<string, string> = {
  nova: "Nova",
  priprema: "U pripremi",
  gotova: "Gotova",
  recepcija: "Predata",
  otkazana: "Otkazana",
};

export default function ReceiptPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<ReceiptOrder | null>(null);
  const [delivery, setDelivery] = useState<DeliveryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("orders")
        .select(
          `id, created_at, type, table_number, customer_phone, notes, status, total,
           restaurant:restaurants(name, address, phone),
           order_items(id, quantity, price, notes, menu_item:menu_items(name))`
        )
        .eq("id", orderId)
        .single();

      if (error || !data) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setOrder(data as unknown as ReceiptOrder);

      // Load delivery info if delivery type
      if (data.type === "dostava") {
        const { data: del } = await supabase
          .from("deliveries")
          .select("address, status, driver_id")
          .eq("order_id", orderId)
          .single();

        if (del) {
          let driverName: string | null = null;
          if (del.driver_id) {
            const { data: driver } = await supabase
              .from("drivers")
              .select("name")
              .eq("id", del.driver_id)
              .single();
            driverName = driver?.name ?? null;
          }
          setDelivery({
            address: del.address,
            status: del.status,
            driver_name: driverName,
          });
        }
      }

      setLoading(false);
    }
    load();
  }, [orderId]);

  function handleDownload(isDriverCopy = false) {
    if (!order) return;
    const restaurant = Array.isArray(order.restaurant)
      ? order.restaurant[0]
      : order.restaurant;

    downloadReceipt({
      restaurant: {
        name: restaurant.name,
        address: restaurant.address,
        phone: restaurant.phone,
      },
      order: {
        id: order.id,
        created_at: order.created_at,
        type: order.type,
        table_number: order.table_number,
        customer_phone: order.customer_phone,
        notes: order.notes,
        status: order.status,
        total: Number(order.total),
      },
      items: order.order_items.map((oi) => ({
        name: (oi.menu_item as any)?.name ?? "—",
        quantity: oi.quantity,
        price: Number(oi.price),
        notes: oi.notes,
      })),
      delivery: delivery ?? undefined,
      isDriverCopy,
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted">Ucitavanje racuna...</div>
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl mb-4">🧾</div>
        <h1 className="text-xl font-bold">Racun nije pronadjen</h1>
        <p className="mt-2 text-sm text-muted">Proverite QR kod ili ID narudzbine.</p>
      </div>
    );
  }

  const restaurant = Array.isArray(order.restaurant)
    ? order.restaurant[0]
    : order.restaurant;

  const orderDate = new Date(order.created_at);

  return (
    <div className="mx-auto max-w-sm px-4 py-6">
      {/* Receipt card */}
      <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        {/* Header */}
        <div className="bg-gray-900 px-6 py-4 text-center text-white">
          <h1 className="text-lg font-bold">{restaurant.name}</h1>
          {restaurant.address && (
            <p className="mt-0.5 text-xs text-gray-300">{restaurant.address}</p>
          )}
          {restaurant.phone && (
            <p className="text-xs text-gray-300">Tel: {restaurant.phone}</p>
          )}
        </div>

        <div className="px-6 py-4">
          {/* Order ID */}
          <div className="mb-4 text-center">
            <p className="text-xs text-muted">Racun</p>
            <p className="font-mono text-lg font-bold">
              #{order.id.slice(0, 8).toUpperCase()}
            </p>
          </div>

          {/* Info rows */}
          <div className="mb-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Datum:</span>
              <span className="font-medium">
                {orderDate.toLocaleDateString("sr-RS")} {orderDate.toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Tip:</span>
              <span className="font-medium">{TYPE_LABELS[order.type] || order.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Status:</span>
              <span className="font-medium">{STATUS_LABELS[order.status] || order.status}</span>
            </div>
            {order.table_number && (
              <div className="flex justify-between">
                <span className="text-muted">Sto:</span>
                <span className="font-medium">#{order.table_number}</span>
              </div>
            )}
            {order.customer_phone && (
              <div className="flex justify-between">
                <span className="text-muted">Telefon:</span>
                <span className="font-medium">{order.customer_phone}</span>
              </div>
            )}
            {delivery && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted">Adresa:</span>
                  <span className="font-medium text-right max-w-[60%]">{delivery.address}</span>
                </div>
                {delivery.driver_name && (
                  <div className="flex justify-between">
                    <span className="text-muted">Dostavljac:</span>
                    <span className="font-medium">{delivery.driver_name}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-dashed border-gray-300 my-3" />

          {/* Items */}
          <div className="space-y-2">
            {order.order_items.map((oi) => (
              <div key={oi.id}>
                <div className="flex justify-between text-sm">
                  <span>
                    <span className="font-medium">{oi.quantity}x</span>{" "}
                    {(oi.menu_item as any)?.name}
                  </span>
                  <span className="font-medium">
                    {(Number(oi.price) * oi.quantity).toLocaleString("sr-RS")} RSD
                  </span>
                </div>
                {oi.notes && (
                  <p className="text-xs text-muted ml-6">({oi.notes})</p>
                )}
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="border-t border-dashed border-gray-300 my-3" />
          <div className="flex justify-between text-lg font-bold">
            <span>UKUPNO</span>
            <span>{Number(order.total).toLocaleString("sr-RS")} RSD</span>
          </div>

          {/* Notes */}
          {order.notes && (
            <div className="mt-3 rounded-lg bg-yellow-50 px-3 py-2 text-xs text-yellow-800">
              Napomena: {order.notes}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-3 text-center text-xs text-muted">
          Hvala na poseti!
        </div>
      </div>

      {/* Action buttons */}
      <div className="mt-4 flex gap-2">
        <button
          onClick={() => handleDownload(false)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand py-3 font-semibold text-white hover:bg-brand-dark"
        >
          <Download size={18} />
          Preuzmi PDF
        </button>
        <button
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 font-medium hover:bg-gray-50"
        >
          <Printer size={18} />
        </button>
      </div>

      {/* Driver copy button (for delivery orders) */}
      {order.type === "dostava" && (
        <button
          onClick={() => handleDownload(true)}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-orange-300 bg-orange-50 py-3 font-semibold text-orange-700 hover:bg-orange-100"
        >
          <Download size={18} />
          Kopija za dostavljaca (PDF)
        </button>
      )}
    </div>
  );
}
