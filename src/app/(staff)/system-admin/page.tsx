"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Store, ShoppingCart, Users, Truck } from "lucide-react";
import Link from "next/link";

interface Stats {
  restaurants: number;
  orders_today: number;
  total_revenue_today: number;
  drivers: number;
}

export default function SystemAdminDashboard() {
  const [stats, setStats] = useState<Stats>({ restaurants: 0, orders_today: 0, total_revenue_today: 0, drivers: 0 });
  const [restaurants, setRestaurants] = useState<{ id: string; name: string; slug: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [restsRes, ordersRes, driversRes] = await Promise.all([
        supabase.from("restaurants").select("id, name, slug, created_at").order("created_at", { ascending: false }),
        supabase.from("orders").select("total").gte("created_at", todayStart.toISOString()).neq("status", "otkazana"),
        supabase.from("drivers").select("id").eq("active", true),
      ]);

      const rests = restsRes.data || [];
      const orders = ordersRes.data || [];
      const drivers = driversRes.data || [];

      setRestaurants(rests);
      setStats({
        restaurants: rests.length,
        orders_today: orders.length,
        total_revenue_today: orders.reduce((s, o) => s + Number(o.total), 0),
        drivers: drivers.length,
      });
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted">Ucitavanje...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted"><Store size={16} /> Restorani</div>
          <div className="mt-1 text-2xl font-bold">{stats.restaurants}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted"><ShoppingCart size={16} /> Narudzbine danas</div>
          <div className="mt-1 text-2xl font-bold">{stats.orders_today}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted"><ShoppingCart size={16} /> Promet danas</div>
          <div className="mt-1 text-2xl font-bold">{stats.total_revenue_today.toLocaleString("sr-RS")} RSD</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted"><Truck size={16} /> Aktivni vozaci</div>
          <div className="mt-1 text-2xl font-bold">{stats.drivers}</div>
        </div>
      </div>

      <h2 className="mb-4 text-lg font-semibold">Restorani</h2>
      <div className="space-y-3">
        {restaurants.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl border border-border bg-white p-4">
            <div>
              <h3 className="font-semibold">{r.name}</h3>
              <p className="text-sm text-muted">/r/{r.slug}</p>
            </div>
            <div className="flex gap-2">
              <Link
                href={`/r/${r.slug}`}
                target="_blank"
                className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50"
              >
                Meni
              </Link>
              <Link
                href={`/system-admin/restaurants/${r.id}`}
                className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-dark"
              >
                Upravljaj
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
