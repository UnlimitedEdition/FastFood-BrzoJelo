"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BarChart3, Store } from "lucide-react";

interface RestaurantStats {
  id: string;
  name: string;
  slug: string;
  orders_count: number;
  revenue: number;
}

export default function GlobalAnalyticsPage() {
  const [stats, setStats] = useState<RestaurantStats[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: restaurants } = await supabase.from("restaurants").select("id, name, slug");
      if (!restaurants) { setLoading(false); return; }

      const last30 = new Date();
      last30.setDate(last30.getDate() - 30);

      const { data: orders } = await supabase
        .from("orders")
        .select("restaurant_id, total")
        .gte("created_at", last30.toISOString())
        .neq("status", "otkazana");

      const ordersByRest = new Map<string, { count: number; revenue: number }>();
      (orders || []).forEach((o) => {
        const e = ordersByRest.get(o.restaurant_id) || { count: 0, revenue: 0 };
        e.count++;
        e.revenue += Number(o.total);
        ordersByRest.set(o.restaurant_id, e);
      });

      setStats(
        restaurants.map((r) => ({
          id: r.id,
          name: r.name,
          slug: r.slug,
          orders_count: ordersByRest.get(r.id)?.count || 0,
          revenue: Math.round(ordersByRest.get(r.id)?.revenue || 0),
        })).sort((a, b) => b.revenue - a.revenue)
      );
      setLoading(false);
    }
    load();
  }, []);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center text-muted">Ucitavanje...</div>;

  const totalOrders = stats.reduce((s, r) => s + r.orders_count, 0);
  const totalRevenue = stats.reduce((s, r) => s + r.revenue, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="mb-6 flex items-center gap-2 text-2xl font-bold"><BarChart3 size={24} /> Globalna analitika (30 dana)</h1>

      <div className="mb-8 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Ukupan promet</div>
          <div className="mt-1 text-2xl font-bold">{totalRevenue.toLocaleString("sr-RS")} RSD</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Ukupno narudzbina</div>
          <div className="mt-1 text-2xl font-bold">{totalOrders}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Restorani</div>
          <div className="mt-1 text-2xl font-bold">{stats.length}</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-white">
        <table className="w-full">
          <thead className="border-b border-border bg-gray-50 text-left text-sm text-muted">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Restoran</th>
              <th className="px-4 py-3 text-center">Narudzbine</th>
              <th className="px-4 py-3 text-right">Promet (RSD)</th>
              <th className="px-4 py-3 text-right">Prosek</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {stats.map((r, i) => (
              <tr key={r.id}>
                <td className="px-4 py-3 text-sm text-muted">{i + 1}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-xs text-muted">/r/{r.slug}</div>
                </td>
                <td className="px-4 py-3 text-center font-medium">{r.orders_count}</td>
                <td className="px-4 py-3 text-right font-semibold">{r.revenue.toLocaleString("sr-RS")}</td>
                <td className="px-4 py-3 text-right text-sm text-muted">
                  {r.orders_count > 0 ? Math.round(r.revenue / r.orders_count).toLocaleString("sr-RS") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
