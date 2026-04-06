"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  UtensilsCrossed,
  QrCode,
  BarChart3,
  Package,
  Megaphone,
  ChefHat,
  LogOut,
  Truck,
  ClipboardList,
  HandPlatter,
  Eye,
  MoreHorizontal,
  Settings,
  Users,
  Shield,
} from "lucide-react";

const PRIMARY_NAV = [
  { href: "/orders", label: "Narudžbine", icon: ClipboardList },
  { href: "/kitchen", label: "Kuhinja", icon: ChefHat },
  { href: "/admin/pickup", label: "Recepcija", icon: HandPlatter },
  { href: "/driver", label: "Dostava", icon: Truck },
];

const MORE_NAV = [
  { href: "/admin/menu", label: "Uredi meni", icon: UtensilsCrossed },
  { href: "/admin/qr", label: "QR Kodovi", icon: QrCode },
  { href: "/admin/analytics", label: "Analitika", icon: BarChart3 },
  { href: "/admin/inventory", label: "Zalihe", icon: Package },
  { href: "/admin/drivers", label: "Dostavljači", icon: Truck },
  { href: "/admin/staff", label: "Osoblje", icon: Users },
  { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
  { href: "/admin/audit", label: "Audit Log", icon: Shield },
  { href: "/admin/settings", label: "Podešavanja", icon: Settings },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadSlug() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("slug")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) setSlug(restaurant.slug);
    }
    loadSlug();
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

  const isMoreActive = MORE_NAV.some((item) => pathname.startsWith(item.href));

  return (
    <nav className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
        <Link href="/admin/menu" className="text-lg font-bold text-brand shrink-0">
          🍔 BrzoJelo
        </Link>

        <div className="flex items-center gap-1">
          {/* Primary nav — always visible */}
          {PRIMARY_NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-brand/10 text-brand"
                    : "text-muted hover:bg-gray-100"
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
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-gray-100"
              title="Pregled menija"
            >
              <Eye size={16} />
              <span className="hidden sm:inline">Meni</span>
            </Link>
          )}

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
              <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-xl border border-border bg-white py-1 shadow-lg">
                {MORE_NAV.map((item) => {
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition ${
                        active
                          ? "bg-brand/10 text-brand font-medium"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <item.icon size={16} />
                      {item.label}
                    </Link>
                  );
                })}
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
