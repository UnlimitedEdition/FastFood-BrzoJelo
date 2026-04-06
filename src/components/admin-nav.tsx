"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import {
  UtensilsCrossed,
  BarChart3,
  Package,
  Megaphone,
  ChefHat,
  LogOut,
  Truck,
  ClipboardList,
  HandPlatter,
  Eye,
  Settings,
  Users,
  Shield,
  Monitor,
} from "lucide-react";
import type { StationConfig, ModuleKey } from "@/lib/types/database";
import { getStationConfig } from "@/lib/station-presets";

const DEFAULT_PRIMARY_NAV = [
  { href: "/orders", label: "Narudžbine", icon: ClipboardList, module: null },
  { href: "/kitchen", label: "Kuhinja", icon: ChefHat, module: null },
  { href: "/admin/pickup", label: "Recepcija", icon: HandPlatter, module: null },
  { href: "/driver", label: "Dostava", icon: Truck, module: "delivery_basic" as ModuleKey },
];

const MORE_NAV = [
  { href: "/admin/menu", label: "Uredi meni", icon: UtensilsCrossed, module: null },
  { href: "/admin/analytics", label: "Analitika", icon: BarChart3, module: "analytics" as ModuleKey },
  { href: "/admin/inventory", label: "Zalihe", icon: Package, module: "inventory" as ModuleKey },
  { href: "/admin/drivers", label: "Dostavljači", icon: Truck, module: "delivery_basic" as ModuleKey },
  { href: "/admin/staff", label: "Osoblje", icon: Users, module: null },
  { href: "/admin/marketing", label: "Marketing", icon: Megaphone, module: "marketing" as ModuleKey },
  { href: "/admin/audit", label: "Audit Log", icon: Shield, module: "staff_management" as ModuleKey },
  { href: "/admin/settings", label: "Podešavanja", icon: Settings, module: null },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const [stationConfig, setStationConfig] = useState<StationConfig | null>(null);
  const [enabledModules, setEnabledModules] = useState<ModuleKey[]>([]);
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadSlugAndConfig() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, slug, settings")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) {
        setSlug(restaurant.slug);
        setStationConfig(getStationConfig(restaurant.settings as Record<string, unknown>));

        // Load enabled modules
        const { data: mods } = await supabase
          .from("restaurant_modules")
          .select("module_key")
          .eq("restaurant_id", restaurant.id)
          .eq("enabled", true);
        if (mods) {
          setEnabledModules(mods.map((m) => m.module_key as ModuleKey));
        }
      }

      // Check if user is system admin
      const { data: sysAdmin } = await supabase
        .from("system_admins")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (sysAdmin) setIsSystemAdmin(true);
    }
    loadSlugAndConfig();
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
  }

  // Filter nav items by enabled modules
  const hasModule = (key: ModuleKey | null) => key === null || enabledModules.includes(key);

  // Build dynamic primary nav based on station config
  // Station config always applies regardless of multi_station module
  const primaryNav = (() => {
    if (!stationConfig || stationConfig.mode === 4) {
      return DEFAULT_PRIMARY_NAV.filter((item) => hasModule(item.module));
    }
    // For modes 1-3, show station links instead of individual pages
    return stationConfig.stations.map((station, idx) => ({
      href: `/station/${idx + 1}`,
      label: station.label,
      icon: Monitor,
      module: null,
    }));
  })();

  const filteredMoreNav = MORE_NAV.filter((item) => hasModule(item.module));
  const isMoreActive = filteredMoreNav.some((item) => pathname.startsWith(item.href));

  return (
    <nav className="border-b border-border dark:border-gray-700 bg-white dark:bg-[#1a1a1a] shadow-sm dark:shadow-none">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
        <Link href="/admin/menu" className="text-lg font-bold text-brand shrink-0">
          🍔 BrzoJelo
        </Link>

        <div className="flex items-center gap-1">
          {/* Primary nav — dynamic based on station config */}
          {primaryNav.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-brand/10 text-brand"
                    : "text-muted hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                <item.icon size={16} />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}

          {/* Preview menu */}
          {slug && (
            <Link
              href={`/r/${slug}`}
              target="_blank"
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-gray-100 dark:hover:bg-gray-800"
              title="Pregled menija"
            >
              <Eye size={16} />
              <span className="hidden sm:inline">Meni</span>
            </Link>
          )}

          <ThemeToggle />

          {/* More dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isMoreActive
                  ? "bg-brand/10 text-brand"
                  : "text-muted hover:bg-gray-100"
              }`}
            >
              <Settings size={16} />
              <span className="hidden sm:inline">Upravljanje</span>
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-xl border border-border dark:border-gray-700 bg-white dark:bg-[#1e1e1e] py-1 shadow-lg">
                {filteredMoreNav.map((item) => {
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition ${
                        active
                          ? "bg-brand/10 text-brand font-medium"
                          : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                    >
                      <item.icon size={16} />
                      {item.label}
                    </Link>
                  );
                })}
                {isSystemAdmin && (
                  <>
                    <div className="my-1 border-t border-border" />
                    <Link
                      href="/system-admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-purple-700 transition hover:bg-purple-50"
                    >
                      <Shield size={16} />
                      System Admin
                    </Link>
                  </>
                )}
                <div className="my-1 border-t border-border" />
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 transition hover:bg-red-50"
                >
                  <LogOut size={16} />
                  Odjava
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
