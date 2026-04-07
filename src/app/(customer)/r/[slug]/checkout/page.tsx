"use client";

import { useState, useEffect } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useCart, getItemPrice } from "@/hooks/use-cart";
import { useToast } from "@/components/toast";
import type { OrderType } from "@/lib/types/database";
import { subscribeToPush, registerServiceWorker } from "@/lib/notifications";
import { verifyTableToken } from "@/lib/table-token";
import { saveRecentOrder } from "@/lib/recent-orders";
import { createClient } from "@/lib/supabase/client";

export default function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const tableNumber = searchParams.get("table");
  const tableToken = searchParams.get("token");
  const router = useRouter();

  const { items, total, clearCart } = useCart();
  const { showToast } = useToast();

  const hasTable = !!tableNumber;
  const [orderType, setOrderType] = useState<OrderType>(
    hasTable ? "na_mestu" : "za_poneti"
  );
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [customerLat, setCustomerLat] = useState<number | null>(null);
  const [customerLng, setCustomerLng] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);

  // Auto-fill phone and address from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("brzojelo-customer");
      if (saved) {
        const { phone: p, address: a } = JSON.parse(saved);
        if (p) setPhone(p);
        if (a) setAddress(a);
      }
    } catch {}
  }, []);

  // Check if delivery module is enabled for this restaurant
  useEffect(() => {
    async function checkDelivery() {
      const supabase = createClient();
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id")
        .eq("slug", slug)
        .single();
      if (!restaurant) return;

      const { data: mod } = await supabase
        .from("restaurant_modules")
        .select("enabled")
        .eq("restaurant_id", restaurant.id)
        .eq("module_key", "delivery_basic")
        .eq("enabled", true)
        .maybeSingle();

      setDeliveryEnabled(!!mod);
    }
    checkDelivery();
  }, [slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    // Verify table token (skip if no token — GPS-based table selection)
    if (tableNumber && tableToken) {
      const valid = await verifyTableToken(slug, parseInt(tableNumber), tableToken);
      if (!valid) {
        showToast("Nevažeći QR kod za sto. Skenirajte ponovo.", "error");
        return;
      }
    }

    if (orderType === "dostava" && !address.trim()) {
      showToast("Unesite adresu za dostavu", "warning");
      return;
    }
    if (orderType === "dostava" && !phone.trim()) {
      showToast("Unesite broj telefona za dostavu", "warning");
      return;
    }
    setSubmitting(true);

    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurant_slug: slug,
        items: items.map((i) => ({
          menu_item_id: i.menuItem.id,
          quantity: i.quantity,
          notes: i.notes || null,
          variant_id: i.selectedVariantId ?? null,
          addon_ids: i.selectedAddonIds ?? [],
        })),
        table_number: tableNumber ? parseInt(tableNumber) : null,
        type: orderType,
        customer_phone: phone || null,
        notes: notes || null,
        address: address || null,
        customer_lat: customerLat,
        customer_lng: customerLng,
      }),
    });

    const result = await res.json();

    if (!res.ok) {
      showToast(result.error || "Greška pri slanju narudžbine", "error");
      setSubmitting(false);
      return;
    }

    // Save customer info for auto-fill next time
    if (phone.trim() || address.trim()) {
      localStorage.setItem("brzojelo-customer", JSON.stringify({
        phone: phone.trim(),
        address: address.trim(),
      }));
    }

    setOrderId(result.order_id);
    saveRecentOrder({
      orderId: result.order_id,
      restaurantSlug: slug,
      total: result.total,
      createdAt: new Date().toISOString(),
    });
    clearCart();

    // Offer push notifications so customer can track order status
    registerServiceWorker().then(() => {
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then((perm) => {
          if (perm === "granted") {
            subscribeToPush("customer", result.order_id, { order_id: result.order_id });
          }
        });
      } else if ("Notification" in window && Notification.permission === "granted") {
        subscribeToPush("customer", result.order_id, { order_id: result.order_id });
      }
    });
  }

  if (orderId) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl mb-4">✅</div>
        <h1 className="text-2xl font-bold">Narudžbina poslata!</h1>
        <p className="mt-2 text-muted">
          Vaša narudžbina je primljena i biće pripremljena u najkraćem roku.
        </p>
        <p className="mt-1 text-sm text-muted">ID: {orderId.slice(0, 8)}</p>

        <a
          href={`/track/${orderId}`}
          className="mt-6 rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark"
        >
          Prati narudžbinu →
        </a>

        <button
          onClick={() => router.push(`/r/${slug}${tableNumber ? `?table=${tableNumber}` : ""}`)}
          className="mt-3 text-sm text-muted underline hover:no-underline"
        >
          Nazad na meni
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Vaša narudžbina</h1>

      <div className="mb-6 space-y-3">
        {items.map((item, idx) => {
          const unitPrice = getItemPrice(item);
          return (
            <div
              key={`${item.menuItem.id}-${idx}`}
              className="rounded-lg border border-border bg-white p-3 dark:bg-[#1e1e1e] dark:border-gray-700"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">{item.menuItem.name}</span>
                  <span className="ml-2 text-sm text-muted">x{item.quantity}</span>
                </div>
                <span className="font-semibold">
                  {(unitPrice * item.quantity).toFixed(0)} RSD
                </span>
              </div>
              {item.selectedVariantName && (
                <p className="text-xs text-brand mt-0.5">{item.selectedVariantName} — {Number(item.selectedVariantPrice).toFixed(0)} RSD</p>
              )}
              {(item.selectedAddonNames?.length ?? 0) > 0 && (
                <p className="text-xs text-muted mt-0.5">+ {item.selectedAddonNames.join(", ")} (+{Number(item.selectedAddonsPrice || 0).toFixed(0)} RSD)</p>
              )}
              {item.notes && (
                <p className="text-xs text-muted italic mt-0.5">{item.notes}</p>
              )}
            </div>
          );
        })}
        <div className="flex items-center justify-between border-t border-border pt-3 text-lg font-bold">
          <span>Ukupno</span>
          <span className="text-brand">{total().toFixed(0)} RSD</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">
            Tip narudžbine
          </label>
          <div className="flex gap-2">
            {(
              [
                { value: "na_mestu", label: "Na mestu", needsTable: true },
                { value: "za_poneti", label: "Za poneti", needsTable: false },
                ...(deliveryEnabled ? [{ value: "dostava" as const, label: "Dostava", needsTable: false }] : []),
              ] as const
            ).map((opt) => {
              const disabled = opt.needsTable && !hasTable;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    if (disabled) return;
                    setOrderType(opt.value);
                    if (opt.value === "dostava" && "geolocation" in navigator) {
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          setCustomerLat(pos.coords.latitude);
                          setCustomerLng(pos.coords.longitude);
                        },
                        () => {} // GPS optional — server will skip distance check without coords
                      );
                    }
                  }}
                  disabled={disabled}
                  className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                    disabled
                      ? "border-gray-200 text-gray-300 cursor-not-allowed"
                      : orderType === opt.value
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-border hover:bg-gray-50"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {tableNumber && (
          <div className="rounded-lg bg-gray-100 px-4 py-2 text-sm">
            Sto #{tableNumber}
          </div>
        )}

        {orderType === "dostava" && (
          <div>
            <label className="mb-1 block text-sm font-medium">
              Adresa za dostavu
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Npr. Knez Mihailova 10, Beograd"
              required
              className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium">
            Telefon {orderType === "dostava" ? "" : "(opciono)"}
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="06x xxx xxxx"
            className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Napomena (opciono)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Npr. bez luka, ekstra sos..."
            rows={2}
            className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || items.length === 0}
          className="w-full rounded-xl bg-brand py-3 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-50"
        >
          {submitting ? "Slanje..." : `Naruči — ${total().toFixed(0)} RSD`}
        </button>
      </form>
    </div>
  );
}
