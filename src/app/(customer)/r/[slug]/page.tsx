"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Category, MenuItem } from "@/lib/types/database";
import { useCart } from "@/hooks/use-cart";
import { CartBar } from "@/components/cart-bar";
import { MenuItemCard } from "@/components/menu-item-card";
import { verifyTableToken } from "@/lib/table-token";
import { checkLocation } from "@/lib/geofence";
import { MapPin } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { getActiveOrdersForSlug } from "@/lib/recent-orders";
import Link from "next/link";

interface CategoryWithItems extends Category {
  menu_items: MenuItem[];
}

type LocationStatus = "checking" | "in_range" | "out_of_range" | "denied" | "no_gps";

export default function RestaurantMenuPage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const tableNumber = searchParams.get("table");
  const tableToken = searchParams.get("token");

  const [categories, setCategories] = useState<CategoryWithItems[]>([]);
  const [restaurantName, setRestaurantName] = useState("");
  const [loading, setLoading] = useState(true);
  const [validTable, setValidTable] = useState(true);
  const [activeOrders, setActiveOrders] = useState<{ orderId: string; total: number }[]>([]);

  // Geofence state
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("checking");
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [tableCount, setTableCount] = useState(0);

  // The effective table: from QR token, or from GPS + selection
  const effectiveTable = validTable && tableNumber
    ? parseInt(tableNumber)
    : locationStatus === "in_range" && selectedTable
    ? selectedTable
    : null;

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, name, lat, lng, geofence_radius, settings")
        .eq("slug", slug)
        .single();

      if (!restaurant) return;
      setRestaurantName(restaurant.name);

      // Verify table token if present
      if (tableNumber) {
        if (!tableToken) {
          setValidTable(false);
        } else {
          const valid = await verifyTableToken(slug, parseInt(tableNumber), tableToken);
          setValidTable(valid);
        }
      }

      // Check geolocation if no valid table token
      if (!tableNumber || !tableToken) {
        if (restaurant.lat && restaurant.lng) {
          const result = await checkLocation(
            restaurant.lat,
            restaurant.lng,
            restaurant.geofence_radius ?? 50
          );
          if (result.distance === -1) {
            setLocationStatus("denied");
          } else {
            setLocationStatus(result.inRange ? "in_range" : "out_of_range");
          }
        } else {
          setLocationStatus("no_gps");
        }
      } else {
        setLocationStatus("no_gps"); // Don't need GPS if valid QR
      }

      // Get table count from settings or default
      const settings = restaurant.settings as Record<string, unknown>;
      setTableCount((settings?.tableCount as number) || 20);

      const { data: cats } = await supabase
        .from("categories")
        .select("*, menu_items(*)")
        .eq("restaurant_id", restaurant.id)
        .order("sort_order");

      if (cats) {
        setCategories(
          cats.map((c) => ({
            ...c,
            menu_items: (c.menu_items as MenuItem[]).filter((i) => i.available),
          }))
        );
      }
      setLoading(false);

      // Check for active orders — verify status from database
      const recent = getActiveOrdersForSlug(slug);
      if (recent.length > 0) {
        const ids = recent.map((o) => o.orderId);
        const { data: liveOrders } = await supabase
          .from("orders")
          .select("id, status")
          .in("id", ids);
        const stillActive = recent.filter((o) => {
          const live = liveOrders?.find((lo) => lo.id === o.orderId);
          return live && !["recepcija", "otkazana"].includes(live.status);
        });
        setActiveOrders(stillActive);
      }
    }
    load();
  }, [slug, tableNumber, tableToken]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg text-muted">Učitavanje menija...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg pb-24">
      <header className="sticky top-0 z-10 border-b border-border bg-white/95 px-4 py-4 backdrop-blur dark:bg-[#1a1a1a]/95">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">{restaurantName}</h1>
          <ThemeToggle />
        </div>

        {/* Valid QR table */}
        {tableNumber && validTable && (
          <p className="text-sm text-muted">Sto #{tableNumber}</p>
        )}

        {/* Invalid QR */}
        {tableNumber && !validTable && locationStatus !== "in_range" && (
          <p className="text-sm text-red-600 font-medium">
            Nevažeći QR kod. Skenirajte ponovo sa stola.
          </p>
        )}

        {/* In range — pick a table */}
        {locationStatus === "in_range" && !effectiveTable && (
          <div className="mt-2 flex items-center gap-2">
            <MapPin size={16} className="text-green-600 shrink-0" />
            <span className="text-sm text-green-700 font-medium">U lokalu ste!</span>
            <select
              value={selectedTable ?? ""}
              onChange={(e) => setSelectedTable(parseInt(e.target.value) || null)}
              className="rounded-lg border border-border px-2 py-1 text-sm"
            >
              <option value="">Izaberite sto</option>
              {Array.from({ length: tableCount }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Sto #{n}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* In range with selected table */}
        {locationStatus === "in_range" && selectedTable && (
          <div className="mt-1 flex items-center gap-2">
            <MapPin size={14} className="text-green-600" />
            <span className="text-sm text-green-700">
              U lokalu — Sto #{selectedTable}
            </span>
            <button
              onClick={() => setSelectedTable(null)}
              className="text-xs text-muted underline hover:no-underline"
            >
              promeni
            </button>
          </div>
        )}

        {/* Out of range, no QR */}
        {locationStatus === "out_of_range" && !validTable && !tableNumber && (
          <p className="mt-1 text-sm text-muted">
            Niste u lokalu — možete naručiti za poneti ili dostavu.
          </p>
        )}
      </header>

      {/* Active order — subtle single banner */}
      {activeOrders.length > 0 && (
        <Link
          href={`/track/${activeOrders[0].orderId}`}
          className="flex items-center justify-between border-b border-orange-200 bg-orange-50 px-4 py-2 text-sm dark:bg-orange-950/30 dark:border-orange-900"
        >
          <span className="text-orange-700 dark:text-orange-300">
            {activeOrders.length === 1
              ? `Narudzbina u toku`
              : `${activeOrders.length} narudzbine u toku`}
          </span>
          <span className="font-semibold text-brand">Prati →</span>
        </Link>
      )}

      <nav className="sticky top-[73px] z-10 flex gap-2 overflow-x-auto border-b border-border bg-white/95 px-4 py-2 backdrop-blur dark:bg-[#1a1a1a]/95">
        {categories.map((cat) => (
          <a
            key={cat.id}
            href={`#cat-${cat.id}`}
            className="shrink-0 rounded-full border border-border px-3 py-1 text-sm font-medium transition hover:bg-gray-100"
          >
            {cat.name}
          </a>
        ))}
      </nav>

      <div className="px-4">
        {categories.map((cat) => (
          <section key={cat.id} id={`cat-${cat.id}`} className="pt-6">
            <h2 className="mb-3 text-lg font-semibold">{cat.name}</h2>
            <div className="grid gap-3">
              {cat.menu_items.map((item) => (
                <MenuItemCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <CartBar
        slug={slug}
        tableNumber={effectiveTable?.toString() ?? null}
        tableToken={validTable ? tableToken : null}
      />
    </div>
  );
}
