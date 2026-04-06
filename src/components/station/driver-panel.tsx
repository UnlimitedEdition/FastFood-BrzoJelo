"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Delivery, Order, OrderItem, MenuItem, DeliveryStatus } from "@/lib/types/database";
import { MapPin, Phone, Navigation, Check, Truck, Bell, Clock, MessageCircle } from "lucide-react";
import { playNotificationSound } from "@/lib/notifications";
import { QRCodeSVG } from "qrcode.react";
import DeliveryPhoto from "@/components/delivery/delivery-photo";

interface DeliveryWithOrder extends Delivery {
  order: Order & {
    order_items: (OrderItem & { menu_item: MenuItem })[];
  };
}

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

interface DriverPanelProps {
  restaurantId: string;
  driverId?: string | null;
  enableGps?: boolean;
}

export default function DriverPanel({ restaurantId, driverId, enableGps = true }: DriverPanelProps) {
  const isAdminMode = !driverId;
  const [myDeliveries, setMyDeliveries] = useState<DeliveryWithOrder[]>([]);
  const [available, setAvailable] = useState<DeliveryWithOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [completedOrder, setCompletedOrder] = useState<{ orderId: string; total: number } | null>(null);
  const geoWatchRef = useRef<number | null>(null);

  // Accept/reject state
  const [pendingAccept, setPendingAccept] = useState<DeliveryWithOrder | null>(null);
  const [acceptTimer, setAcceptTimer] = useState(60);
  const acceptTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Photo proof state
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [requiresPhoto, setRequiresPhoto] = useState(false);

  const supabase = createClient();

  const loadDeliveries = useCallback(async () => {
    if (isAdminMode) {
      // Admin mode: show all deliveries for this restaurant, filtered at DB level
      const [{ data: claimed }, { data: unclaimed }] = await Promise.all([
        supabase
          .from("deliveries")
          .select("*, order:orders!inner(*, order_items(*, menu_item:menu_items(*)))")
          .eq("order.restaurant_id", restaurantId)
          .not("driver_id", "is", null)
          .in("status", ["ceka", "preuzeta", "na_putu"])
          .order("created_at"),
        supabase
          .from("deliveries")
          .select("*, order:orders!inner(*, order_items(*, menu_item:menu_items(*)))")
          .eq("order.restaurant_id", restaurantId)
          .is("driver_id", null)
          .eq("status", "ceka")
          .order("created_at"),
      ]);

      if (claimed) setMyDeliveries(claimed as unknown as DeliveryWithOrder[]);
      if (unclaimed) setAvailable(unclaimed as unknown as DeliveryWithOrder[]);
    } else {
      const [{ data: mine }, { data: unassigned }] = await Promise.all([
        supabase
          .from("deliveries")
          .select("*, order:orders(*, order_items(*, menu_item:menu_items(*)))")
          .eq("driver_id", driverId!)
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
    }
    setLoading(false);
  }, [driverId, isAdminMode, restaurantId, supabase]);

  useEffect(() => {
    loadDeliveries();

    const channel = supabase
      .channel(`driver-live-${restaurantId}-${driverId ?? "admin"}`)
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
          playNotificationSound();
          loadDeliveries();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [driverId, restaurantId, loadDeliveries, supabase]);

  // GPS tracking - throttled to max once per 15 seconds
  const lastGpsUpdateRef = useRef<number>(0);
  useEffect(() => {
    if (!driverId || !enableGps) return;
    if (!("geolocation" in navigator)) return;

    geoWatchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastGpsUpdateRef.current < 15000) return; // Throttle: 15s min between updates
        lastGpsUpdateRef.current = now;

        const active = myDeliveries.find((d) => d.status === "na_putu");
        if (active) {
          await supabase
            .from("deliveries")
            .update({ lat: pos.coords.latitude, lng: pos.coords.longitude })
            .eq("id", active.id);
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15000 }
    );

    return () => {
      if (geoWatchRef.current !== null) {
        navigator.geolocation.clearWatch(geoWatchRef.current);
      }
    };
  }, [driverId, enableGps, myDeliveries, supabase]);

  // Show accept/reject modal instead of direct claim
  function showAcceptModal(delivery: DeliveryWithOrder) {
    if (isAdminMode) return;
    setPendingAccept(delivery);
    setAcceptTimer(60);
    if (acceptTimerRef.current) clearInterval(acceptTimerRef.current);
    acceptTimerRef.current = setInterval(() => {
      setAcceptTimer((prev) => {
        if (prev <= 1) {
          // Auto-reject on timeout
          rejectDelivery();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function acceptDelivery() {
    if (!pendingAccept || !driverId) return;
    if (acceptTimerRef.current) clearInterval(acceptTimerRef.current);
    await supabase.from("deliveries").update({
      driver_id: driverId,
      accepted_at: new Date().toISOString(),
    }).eq("id", pendingAccept.id);
    setPendingAccept(null);
    await loadDeliveries();
  }

  function rejectDelivery() {
    if (acceptTimerRef.current) clearInterval(acceptTimerRef.current);
    setPendingAccept(null);
  }

  async function pickupFromKitchen(deliveryId: string) {
    await supabase.from("deliveries").update({
      status: "preuzeta",
      picked_up_at: new Date().toISOString(),
    }).eq("id", deliveryId);
    await loadDeliveries();
  }

  async function advanceStatus(deliveryId: string, current: DeliveryStatus) {
    const flow = STATUS_FLOW[current];
    if (!flow) return;

    // If completing delivery, require photo first
    if (flow.next === "dostavljena") {
      if (!photoBlob) {
        setRequiresPhoto(true);
        return;
      }
      // Upload photo
      setUploadingPhoto(true);
      const fileName = `${deliveryId}-${Date.now()}.jpg`;
      const { data: uploadData } = await supabase.storage
        .from("delivery-photos")
        .upload(fileName, photoBlob, { contentType: "image/jpeg" });

      if (uploadData) {
        const { data: urlData } = supabase.storage.from("delivery-photos").getPublicUrl(fileName);
        await supabase.from("delivery_photos").insert({
          delivery_id: deliveryId,
          photo_url: urlData.publicUrl,
        });
      }
      setUploadingPhoto(false);
    }

    await supabase.from("deliveries").update({
      status: flow.next,
      ...(flow.next === "dostavljena" ? { delivered_at: new Date().toISOString() } : {}),
    }).eq("id", deliveryId);

    if (flow.next === "dostavljena") {
      const delivery = myDeliveries.find((d) => d.id === deliveryId);
      if (delivery) {
        await supabase.from("orders").update({ status: "recepcija" }).eq("id", delivery.order_id);

        // Record earnings
        const earningsAmount = Number(delivery.order?.total ?? 0) * 0.15; // 15% of order
        if (driverId) {
          await supabase.from("driver_earnings").insert({
            driver_id: driverId,
            order_id: delivery.order_id,
            delivery_id: deliveryId,
            amount: Math.round(earningsAmount),
          });
        }

        setCompletedOrder({ orderId: delivery.order_id, total: Number(delivery.order?.total ?? 0) });
        setPhotoBlob(null);
        setRequiresPhoto(false);
      }
    }

    await loadDeliveries();
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-gray-400">Učitavanje dostava...</div>
      </div>
    );
  }

  const activeDelivery = myDeliveries.find(
    (d) => d.status === "preuzeta" || d.status === "na_putu"
  );

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {isAdminMode && (
        <div className="mx-4 mt-4 rounded-lg bg-yellow-900/30 border border-yellow-700 px-4 py-2 text-sm text-yellow-300">
          Admin pregled dostava — GPS praćenje nije aktivno
        </div>
      )}

      {/* Accept/Reject modal */}
      {pendingAccept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-gray-800 p-6 text-center">
            <div className="text-4xl mb-3">🛵</div>
            <h2 className="text-xl font-bold">Nova dostava!</h2>
            <div className="mt-3 flex items-start gap-2 text-left">
              <MapPin size={18} className="mt-0.5 text-orange-400 shrink-0" />
              <span className="font-semibold">{pendingAccept.address}</span>
            </div>
            <div className="mt-2 text-sm text-gray-400">
              {pendingAccept.order?.order_items?.length ?? 0} stavki — {Number(pendingAccept.order?.total ?? 0).toLocaleString("sr-RS")} RSD
            </div>

            {/* Timer */}
            <div className="mt-4 mb-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-orange-500 text-2xl font-bold text-orange-400">
                {acceptTimer}
              </div>
              <p className="mt-1 text-xs text-gray-500">sekundi za odgovor</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={rejectDelivery}
                className="flex-1 rounded-xl border border-gray-600 py-3 font-semibold text-gray-300 hover:bg-gray-700"
              >
                Odbij
              </button>
              <button
                onClick={acceptDelivery}
                className="flex-1 rounded-xl bg-green-600 py-3 font-bold text-white hover:bg-green-700"
              >
                Prihvati
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completed delivery modal */}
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
            <button
              onClick={() => setCompletedOrder(null)}
              className="mt-4 w-full rounded-xl border border-gray-300 py-3 font-medium text-gray-600 hover:bg-gray-50"
            >
              Zatvori
            </button>
          </div>
        </div>
      )}

      <div className="px-4 py-4 space-y-4">
        {/* Active delivery */}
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
            {/* Photo proof required before completing delivery */}
            {activeDelivery.status === "na_putu" && (
              <div className="mb-3">
                {requiresPhoto && !photoBlob && (
                  <p className="mb-2 text-sm text-red-400 font-semibold">
                    Morate slikati dokaz pre zavrsetka dostave!
                  </p>
                )}
                <DeliveryPhoto
                  onPhotoTaken={(blob) => { setPhotoBlob(blob); setRequiresPhoto(false); }}
                />
              </div>
            )}

            {STATUS_FLOW[activeDelivery.status] && (
              <button
                onClick={() => advanceStatus(activeDelivery.id, activeDelivery.status)}
                disabled={uploadingPhoto}
                className={`flex w-full items-center justify-center gap-3 rounded-xl py-4 text-lg font-bold text-white ${
                  BUTTON_COLORS[activeDelivery.status]
                } disabled:opacity-50`}
              >
                {uploadingPhoto ? (
                  "Slanje slike..."
                ) : (
                  <>
                    {(() => {
                      const Icon = STATUS_FLOW[activeDelivery.status].icon;
                      return <Icon size={24} />;
                    })()}
                    {STATUS_FLOW[activeDelivery.status].label}
                  </>
                )}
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
              <div key={d.id} className="rounded-2xl border border-gray-700 bg-gray-800 p-4">
                <div className="mb-2 flex items-start gap-2">
                  <MapPin size={18} className="mt-0.5 text-orange-400" />
                  <span className="font-semibold">{d.address}</span>
                </div>
                <div className="mb-3 text-sm text-gray-400">
                  {d.order?.order_items?.length ?? 0} stavki — {Number(d.order?.total ?? 0).toLocaleString("sr-RS")} RSD
                </div>
                {!isAdminMode && (
                  <button
                    onClick={() => showAcceptModal(d)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 font-bold text-white hover:bg-orange-600"
                  >
                    <Truck size={20} />
                    Prijavljujem se za dostavu
                  </button>
                )}
              </div>
            ))}
          </>
        )}

        {/* My claimed deliveries waiting for kitchen */}
        {myDeliveries.filter((d) => d.status === "ceka").length > 0 && (
          <>
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mt-4">
              {isAdminMode ? "Dostave — čekaju kuhinju" : "Moje dostave — čekaju kuhinju"}
            </h3>
            {myDeliveries
              .filter((d) => d.status === "ceka")
              .map((d) => {
                const orderReady = d.order?.status === "gotova";
                return (
                  <div
                    key={d.id}
                    className={`rounded-xl border p-4 ${
                      orderReady ? "border-green-500 bg-green-900/20" : "border-gray-700 bg-gray-800"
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
            <p className="text-sm text-gray-500 mt-1">Nove dostave se pojavljuju automatski.</p>
          </div>
        )}
      </div>
    </div>
  );
}
