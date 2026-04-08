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
  const [notFound, setNotFound] = useState(false);
  const [validTable, setValidTable] = useState(true);
  const [activeOrders, setActiveOrders] = useState<{ orderId: string; total: number }[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [showVariants, setShowVariants] = useState(false);
  const [showAddons, setShowAddons] = useState(false);

  // Geofence state
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("checking");
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [tableCount, setTableCount] = useState(0);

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

      if (!restaurant) {
        setNotFound(true);
        setLoading(false);
        return;
      }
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
          const result = await checkLocation(restaurant.lat, restaurant.lng, restaurant.geofence_radius ?? 50);
          if (result.distance === -1) setLocationStatus("denied");
          else setLocationStatus(result.inRange ? "in_range" : "out_of_range");
        } else {
          setLocationStatus("no_gps");
        }
      } else {
        setLocationStatus("no_gps");
      }

      const settings = restaurant.settings as Record<string, unknown>;
      setTableCount((settings?.tableCount as number) || 20);

      // Check which menu modules are enabled
      const { data: menuMods } = await supabase
        .from("restaurant_modules")
        .select("module_key")
        .eq("restaurant_id", restaurant.id)
        .eq("enabled", true)
        .in("module_key", ["menu_details", "menu_variants", "menu_addons"]);

      if (menuMods) {
        const keys = menuMods.map((m) => m.module_key);
        setShowDetails(keys.includes("menu_details"));
        setShowVariants(keys.includes("menu_variants"));
        setShowAddons(keys.includes("menu_addons"));
      }

      const { data: cats } = await supabase
        .from("categories")
        .select("*, menu_items(*)")
        .eq("restaurant_id", restaurant.id)
        .order("sort_order");

      if (cats) {
        setCategories(
          cats.map((c) => ({
            ...c,
            menu_items: (c.menu_items as MenuItem[]).filter((i) => i.available).sort((a, b) => a.sort_order - b.sort_order),
          }))
        );
      }
      setLoading(false);

      // Check for active orders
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

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <div className="text-6xl">🍔</div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Restoran nije pronađen</h1>
        <p className="text-center text-muted">
          Restoran sa adresom <span className="font-semibold">&quot;/r/{slug}&quot;</span> ne postoji ili je uklonjen.
        </p>
        <Link href="/" className="mt-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark">
          Nazad na početnu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl pb-24">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-white/95 px-4 py-4 backdrop-blur shadow-sm dark:bg-[#1a1a1a]/95 dark:shadow-none lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl text-gray-900 dark:text-white">{restaurantName}</h1>
            {/* Table info */}
            {tableNumber && validTable && (
              <p className="text-sm text-muted">Sto #{tableNumber}</p>
            )}
            {tableNumber && !validTable && locationStatus !== "in_range" && (
              <p className="text-sm text-red-600 font-medium">Nevažeći QR kod. Skenirajte ponovo.</p>
            )}
            {locationStatus === "in_range" && selectedTable && (
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-green-600" />
                <span className="text-sm text-green-700">U lokalu — Sto #{selectedTable}</span>
                <button onClick={() => setSelectedTable(null)} className="text-xs text-muted underline">promeni</button>
              </div>
            )}
            {locationStatus === "out_of_range" && !validTable && !tableNumber && (
              <p className="text-sm text-muted">Niste u lokalu — za poneti ili dostava.</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {/* In range — pick table */}
            {locationStatus === "in_range" && !effectiveTable && (
              <select
                value={selectedTable ?? ""}
                onChange={(e) => setSelectedTable(parseInt(e.target.value) || null)}
                className="rounded-lg border border-border px-2 py-1 text-sm"
              >
                <option value="">Izaberite sto</option>
                {Array.from({ length: tableCount }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>Sto #{n}</option>
                ))}
              </select>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Active order banner */}
      {activeOrders.length > 0 && (
        <Link
          href={`/track/${activeOrders[0].orderId}`}
          className="flex items-center justify-between border-b border-orange-200 bg-orange-50 px-4 py-2 text-sm lg:px-8 dark:bg-orange-950/30"
        >
          <span className="text-orange-700 dark:text-orange-300">
            {activeOrders.length === 1 ? "Narudzbina u toku" : `${activeOrders.length} narudzbine u toku`}
          </span>
          <span className="font-semibold text-brand">Prati →</span>
        </Link>
      )}

      {/* Category nav - horizontal scroll on mobile, wrap on desktop */}
      <nav className="sticky top-[73px] z-10 flex flex-wrap gap-2 overflow-x-auto border-b border-border bg-white/95 px-4 py-2 backdrop-blur lg:px-8 dark:bg-[#1a1a1a]/95">
        {categories.map((cat) => (
          <a
            key={cat.id}
            href={`#cat-${cat.id}`}
            className="shrink-0 rounded-full border border-border px-3 py-1.5 text-sm font-medium transition hover:bg-gray-100 hover:border-brand dark:hover:bg-gray-800"
          >
            {cat.name}
          </a>
        ))}
      </nav>

      {/* Menu items - responsive grid */}
      <div className="px-4 lg:px-8">
        {categories.map((cat) => (
          <section key={cat.id} id={`cat-${cat.id}`} className="pt-6">
            <h2 className="mb-4 text-lg font-semibold sm:text-xl">{cat.name}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cat.menu_items.map((item) => (
                <MenuItemCard key={item.id} item={item} showDetails={showDetails} showVariants={showVariants} showAddons={showAddons} />
              ))}
            </div>
          </section>
        ))}

        {categories.length === 0 && (
          <div className="py-20 text-center text-muted">
            <p className="text-lg">Meni je prazan</p>
            <p className="text-sm mt-1">Restoran još nije dodao stavke.</p>
          </div>
        )}
      </div>

      <CartBar
        slug={slug}
        tableNumber={effectiveTable?.toString() ?? null}
        tableToken={validTable ? tableToken : null}
      />
    </div>
  );
}
