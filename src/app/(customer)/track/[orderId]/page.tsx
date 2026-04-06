"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem, MenuItem, OrderStatus, DeliveryStatus } from "@/lib/types/database";
import { Clock, CheckCircle, ChefHat, Package, Truck, XCircle, FileText, MessageCircle } from "lucide-react";
import Link from "next/link";
import { playNotificationSound } from "@/lib/notifications";
import { estimateMinutes } from "@/lib/geofence";
import DeliveryChat from "@/components/delivery/delivery-chat";
import DeliveryRating from "@/components/delivery/delivery-rating";

const DeliveryMap = dynamic(() => import("@/components/delivery/delivery-map"), { ssr: false });

interface OrderWithItems extends Order {
  order_items: (OrderItem & { menu_item: MenuItem })[];
}

interface StatusHistoryItem {
  id: string;
  status: string;
  created_at: string;
}

interface DeliveryInfo {
  id: string;
  status: DeliveryStatus;
  driver_id: string | null;
  lat: number | null;
  lng: number | null;
  address: string;
}

const ORDER_STEPS: { status: OrderStatus; label: string; icon: typeof Clock; color: string }[] = [
  { status: "nova", label: "Primljena", icon: Clock, color: "blue" },
  { status: "priprema", label: "Priprema se", icon: ChefHat, color: "orange" },
  { status: "gotova", label: "Spremna", icon: Package, color: "green" },
  { status: "recepcija", label: "Preuzeta", icon: CheckCircle, color: "purple" },
];

const DELIVERY_STEPS: { status: DeliveryStatus; label: string }[] = [
  { status: "ceka", label: "Čeka dostavljača" },
  { status: "preuzeta", label: "Dostavljač preuzeo" },
  { status: "na_putu", label: "Na putu do vas" },
  { status: "dostavljena", label: "Dostavljeno" },
];

export default function TrackOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<OrderWithItems | null>(null);
  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [delivery, setDelivery] = useState<DeliveryInfo | null>(null);
  const [restaurantCoords, setRestaurantCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [hasRated, setHasRated] = useState(false);
  const [hasAdvancedDelivery, setHasAdvancedDelivery] = useState(false);

  const supabase = createClient();

  async function loadOrder() {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*, menu_item:menu_items(*))")
      .eq("id", orderId)
      .single();

    if (error || !data) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setOrder(data as unknown as OrderWithItems);

    // Load restaurant coords for map
    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("lat, lng")
      .eq("id", data.restaurant_id)
      .single();
    if (restaurant?.lat && restaurant?.lng) {
      setRestaurantCoords({ lat: restaurant.lat, lng: restaurant.lng });
    }

    // Check if delivery_advanced module is enabled
    const { data: advMod } = await supabase
      .from("restaurant_modules")
      .select("enabled")
      .eq("restaurant_id", data.restaurant_id)
      .eq("module_key", "delivery_advanced")
      .eq("enabled", true)
      .maybeSingle();
    setHasAdvancedDelivery(!!advMod);

    // Load status history
    const { data: hist } = await supabase
      .from("order_status_history")
      .select("id, status, created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true });
    if (hist) setHistory(hist);

    // Load delivery info
    if (data.type === "dostava") {
      const { data: del } = await supabase
        .from("deliveries")
        .select("id, status, driver_id, lat, lng, address")
        .eq("order_id", orderId)
        .single();
      if (del) setDelivery(del as DeliveryInfo);

      // Check if already rated
      if (del) {
        const { data: rating } = await supabase
          .from("delivery_ratings")
          .select("id")
          .eq("delivery_id", del.id)
          .maybeSingle();
        if (rating) setHasRated(true);
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    loadOrder();

    const channel = supabase
      .channel(`track-${orderId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        () => { playNotificationSound(); loadOrder(); }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliveries" },
        () => { playNotificationSound(); loadOrder(); }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_status_history" },
        () => loadOrder()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg text-muted">Učitavanje narudžbine...</div>
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <XCircle size={48} className="mb-4 text-red-400" />
        <h1 className="text-xl font-bold">Narudžbina nije pronađena</h1>
        <p className="mt-2 text-muted text-sm">Proverite link ili kontaktirajte restoran.</p>
      </div>
    );
  }

  const isCancelled = order.status === "otkazana";
  const isDelivery = order.type === "dostava";
  const isReady = order.status === "gotova";
  const isCompleted = order.status === "recepcija" || (isDelivery && delivery?.status === "dostavljena");
  const isDriverEnRoute = isDelivery && delivery?.status === "na_putu";

  // ETA calculation
  const eta = (isDriverEnRoute && delivery?.lat && delivery?.lng && restaurantCoords)
    ? null // Can't compute without customer coords - use driver→restaurant distance as proxy
    : null;

  // Simple ETA: if driver lat/lng exists, estimate from driver position
  let etaMinutes: number | null = null;
  if (isDriverEnRoute && delivery?.lat && delivery?.lng && restaurantCoords) {
    // Rough ETA: we don't have customer coords in delivery table, use address-based estimate
    // For now just show distance-based ETA from driver's current position to restaurant
    // In a real app, we'd geocode the delivery address
    etaMinutes = estimateMinutes(delivery.lat, delivery.lng, restaurantCoords.lat, restaurantCoords.lng);
  }

  function getStepStatus(stepStatus: OrderStatus) {
    const statusOrder: OrderStatus[] = ["nova", "priprema", "gotova", "recepcija"];
    const currentIdx = statusOrder.indexOf(order!.status);
    const stepIdx = statusOrder.indexOf(stepStatus);
    if (isCancelled) return "cancelled";
    if (stepIdx < currentIdx) return "completed";
    if (stepIdx === currentIdx) return "current";
    return "upcoming";
  }

  function formatTime(dateStr: string) {
    return new Date(dateStr).toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-bold">Praćenje narudžbine</h1>
        <p className="text-sm text-muted mt-1">#{order.id.slice(0, 8)}</p>
      </div>

      {/* Cancelled banner */}
      {isCancelled && (
        <div className="mb-6 rounded-xl bg-red-50 border-2 border-red-200 p-4 text-center">
          <XCircle size={32} className="mx-auto mb-2 text-red-500" />
          <p className="font-semibold text-red-700">Narudžbina je otkazana</p>
        </div>
      )}

      {/* Live map - only for delivery_advanced and when driver is en route */}
      {hasAdvancedDelivery && isDelivery && delivery && (delivery.status === "na_putu" || delivery.status === "preuzeta") && (
        <div className="mb-6">
          <DeliveryMap
            driverLat={delivery.lat}
            driverLng={delivery.lng}
            restaurantLat={restaurantCoords?.lat}
            restaurantLng={restaurantCoords?.lng}
            driverLabel="Vaš vozač"
            restaurantLabel="Restoran"
          />
          {etaMinutes && (
            <div className="mt-2 rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 text-center">
              <span className="text-sm text-blue-700">
                Vozač je <strong>~{etaMinutes} min</strong> od vas
              </span>
            </div>
          )}
        </div>
      )}

      {/* Progress steps */}
      {!isCancelled && (
        <div className="mb-8 space-y-4">
          {ORDER_STEPS.map((step, idx) => {
            const status = getStepStatus(step.status);
            const Icon = step.icon;
            const historyEntry = history.find(h => h.status === step.status);

            return (
              <div key={step.status} className="flex items-start gap-4">
                <div className="flex flex-col items-center">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${
                    status === "completed" ? "bg-green-500 text-white" :
                    status === "current" ? `bg-${step.color}-500 text-white animate-pulse` :
                    "bg-gray-200 text-gray-400"
                  }`}>
                    {status === "completed" ? <CheckCircle size={20} /> : <Icon size={20} />}
                  </div>
                  {idx < ORDER_STEPS.length - 1 && (
                    <div className={`w-0.5 h-8 mt-1 ${
                      status === "completed" ? "bg-green-500" : "bg-gray-200"
                    }`} />
                  )}
                </div>
                <div className="pt-1.5">
                  <p className={`font-semibold ${
                    status === "completed" ? "text-green-700" :
                    status === "current" ? "text-gray-900" :
                    "text-gray-400"
                  }`}>
                    {step.label}
                  </p>
                  {historyEntry && (
                    <p className="text-xs text-muted">{formatTime(historyEntry.created_at)}</p>
                  )}
                </div>
              </div>
            );
          })}

          {/* Delivery steps */}
          {isDelivery && delivery && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-blue-800">
                <Truck size={18} />
                Dostava
              </h3>
              <div className="space-y-2">
                {DELIVERY_STEPS.map((ds) => {
                  const deliveryOrder = ["ceka", "preuzeta", "na_putu", "dostavljena"];
                  const currentIdx = deliveryOrder.indexOf(delivery.status);
                  const stepIdx = deliveryOrder.indexOf(ds.status);
                  const done = stepIdx <= currentIdx;
                  const isCurrent = stepIdx === currentIdx;

                  return (
                    <div key={ds.status} className="flex items-center gap-3">
                      <div className={`h-3 w-3 rounded-full ${
                        done ? (isCurrent ? "bg-blue-500 animate-pulse" : "bg-green-500") : "bg-gray-300"
                      }`} />
                      <span className={`text-sm ${done ? "font-medium" : "text-gray-400"}`}>
                        {ds.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chat button - delivery_advanced only */}
      {hasAdvancedDelivery && isDelivery && delivery && delivery.driver_id && !isCompleted && !isCancelled && (
        <div className="mb-4">
          <button
            onClick={() => setShowChat(!showChat)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-200 bg-blue-50 py-3 font-semibold text-blue-700 hover:bg-blue-100"
          >
            <MessageCircle size={18} />
            {showChat ? "Zatvori chat" : "Chat sa vozačem"}
          </button>
          {showChat && (
            <div className="mt-3">
              <DeliveryChat deliveryId={delivery.id} sender="customer" />
            </div>
          )}
        </div>
      )}

      {/* Ready messages */}
      {isReady && !isDelivery && order.type === "na_mestu" && (
        <div className="mb-6 rounded-2xl border-2 border-green-300 bg-green-50 p-5 text-center">
          <Package size={40} className="mx-auto mb-2 text-green-600" />
          <h2 className="text-lg font-bold text-green-800">Narudzbina je spremna!</h2>
          <p className="mt-2 text-sm text-green-700">
            {order.table_number ? `Donecemo vam na sto #${order.table_number}.` : "Bice vam servirana uskoro."}
          </p>
          <p className="mt-1 text-2xl font-bold text-green-800">{Number(order.total).toLocaleString("sr-RS")} RSD</p>
          <Link href={`/receipt/${order.id}`} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700">
            <FileText size={18} /> Pogledaj racun
          </Link>
        </div>
      )}

      {isReady && !isDelivery && order.type === "za_poneti" && (
        <div className="mb-6 rounded-2xl border-2 border-orange-300 bg-orange-50 p-5 text-center">
          <Package size={40} className="mx-auto mb-2 text-orange-600" />
          <h2 className="text-lg font-bold text-orange-800">Narudzbina je spremna!</h2>
          <p className="mt-2 text-sm text-orange-700">Pridjite na kasu za preuzimanje i placanje.</p>
          <p className="mt-1 text-2xl font-bold text-orange-800">{Number(order.total).toLocaleString("sr-RS")} RSD</p>
          <Link href={`/receipt/${order.id}`} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3 font-semibold text-white hover:bg-orange-700">
            <FileText size={18} /> Pogledaj racun
          </Link>
        </div>
      )}

      {isReady && isDelivery && (
        <div className="mb-6 rounded-2xl border-2 border-blue-300 bg-blue-50 p-5 text-center">
          <Truck size={40} className="mx-auto mb-2 text-blue-600" />
          <h2 className="text-lg font-bold text-blue-800">Spremno za dostavu!</h2>
          <p className="mt-1 text-sm text-blue-700">Dostavljac preuzima vasu narudzbinu.</p>
          <p className="mt-1 text-2xl font-bold text-blue-800">{Number(order.total).toLocaleString("sr-RS")} RSD</p>
        </div>
      )}

      {/* Completed */}
      {isCompleted && (
        <div className="mb-6 rounded-2xl border-2 border-green-300 bg-green-50 p-5 text-center">
          <CheckCircle size={40} className="mx-auto mb-2 text-green-600" />
          <h2 className="text-lg font-bold text-green-800">
            {isDelivery ? "Dostavljeno!" : "Preuzeto! Prijatno!"}
          </h2>
          <Link href={`/receipt/${order.id}`} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-green-300 px-5 py-2 text-sm font-medium text-green-700 hover:bg-green-100">
            <FileText size={16} /> Racun
          </Link>
        </div>
      )}

      {/* Rating - delivery_advanced only, after delivery completed */}
      {hasAdvancedDelivery && isDelivery && isCompleted && delivery && delivery.driver_id && !hasRated && (
        <div className="mb-6">
          {showRating ? (
            <DeliveryRating
              deliveryId={delivery.id}
              orderId={order.id}
              driverId={delivery.driver_id}
              onSubmit={() => setHasRated(true)}
            />
          ) : (
            <button
              onClick={() => setShowRating(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-50 border-2 border-yellow-200 py-4 font-semibold text-yellow-700 hover:bg-yellow-100"
            >
              ⭐ Ocenite dostavu
            </button>
          )}
        </div>
      )}

      {/* Order summary */}
      <div className="rounded-xl border border-border bg-white p-4">
        <h3 className="mb-3 font-semibold">Vaša narudžbina</h3>
        <div className="space-y-2">
          {order.order_items.map((oi) => (
            <div key={oi.id} className="flex justify-between text-sm">
              <span><strong>{oi.quantity}x</strong> {oi.menu_item?.name ?? "—"}</span>
              <span className="text-muted">{(oi.quantity * Number(oi.price)).toLocaleString("sr-RS")} RSD</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-border pt-2 font-bold">
            <span>Ukupno</span>
            <span>{Number(order.total).toLocaleString("sr-RS")} RSD</span>
          </div>
        </div>
        <div className="mt-3 flex gap-3 text-xs text-muted">
          <span>{order.type === "na_mestu" ? "Na mestu" : order.type === "za_poneti" ? "Za poneti" : "Dostava"}</span>
          {order.table_number && <span>Sto #{order.table_number}</span>}
          <span>{new Date(order.created_at).toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </div>
    </div>
  );
}
