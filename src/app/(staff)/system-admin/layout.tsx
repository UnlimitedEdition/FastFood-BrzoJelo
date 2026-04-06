"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LayoutDashboard, Store, Shield, BarChart3, LogOut } from "lucide-react";

const NAV = [
  { href: "/system-admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/system-admin/restaurants", label: "Restorani", icon: Store },
  { href: "/system-admin/audit", label: "Audit Log", icon: Shield },
  { href: "/system-admin/analytics", label: "Analitika", icon: BarChart3 },
];

export default function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="border-b border-border bg-gray-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
          <Link href="/system-admin" className="text-lg font-bold text-orange-400 shrink-0">
            BrzoJelo System Admin
          </Link>
          <div className="flex items-center gap-1">
            {NAV.map((item) => {
              const active = pathname === item.href || (item.href !== "/system-admin" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? "bg-white/10 text-orange-400" : "text-gray-300 hover:bg-white/5"
                  }`}
                >
                  <item.icon size={16} />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
            <button
              onClick={handleLogout}
              className="ml-2 flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-400 transition hover:bg-white/5 hover:text-red-400"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}
