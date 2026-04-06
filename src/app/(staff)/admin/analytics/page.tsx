"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { TrendingUp, ShoppingCart, DollarSign, Clock, Download, FileText } from "lucide-react";
import { downloadCSV } from "@/lib/csv-export";
import { exportAnalyticsPDF } from "@/lib/pdf-export";

type Period = "today" | "week" | "month";

interface DailyRevenue {
  day: string;
  order_count: number;
  revenue: number;
  avg_order_value: number;
}

interface TopItem {
  item_name: string;
  total_sold: number;
  total_revenue: number;
}

interface HourlyData {
  hour: number;
  order_count: number;
  revenue: number;
}

const COLORS = ["#e63946", "#457b9d", "#2a9d8f", "#e9c46a", "#f4a261", "#264653", "#a8dadc", "#ff6b6b"];

import ModuleGate from "@/components/module-gate";

export default function AnalyticsPage() {
  return (
    <ModuleGate moduleKey="analytics">
      <AnalyticsContent />
    </ModuleGate>
  );
}

function AnalyticsContent() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("BrzoJelo");
  const [period, setPeriod] = useState<Period>("week");
  const [dailyData, setDailyData] = useState<DailyRevenue[]>([]);
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [hourlyData, setHourlyData] = useState<HourlyData[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, name")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) {
        setRestaurantId(restaurant.id);
        setRestaurantName(restaurant.name);
      }
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaurantId) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, period]);

  async function loadData() {
    setLoading(true);

    const now = new Date();
    let startDate: string;
    if (period === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    } else if (period === "week") {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      startDate = d.toISOString();
    } else {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      startDate = d.toISOString();
    }

    // Daily revenue
    const { data: daily } = await supabase
      .from("orders")
      .select("created_at, total, status")
      .eq("restaurant_id", restaurantId!)
      .neq("status", "otkazana")
      .gte("created_at", startDate)
      .order("created_at");

    if (daily) {
      const byDay = new Map<string, { order_count: number; revenue: number; totals: number[] }>();
      daily.forEach((o) => {
        const day = new Date(o.created_at).toLocaleDateString("sr-RS", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        const existing = byDay.get(day) || { order_count: 0, revenue: 0, totals: [] };
        existing.order_count++;
        existing.revenue += Number(o.total);
        existing.totals.push(Number(o.total));
        byDay.set(day, existing);
      });

      setDailyData(
        Array.from(byDay.entries()).map(([day, d]) => ({
          day,
          order_count: d.order_count,
          revenue: Math.round(d.revenue),
          avg_order_value: Math.round(d.revenue / d.order_count),
        }))
      );

      // Hourly distribution
      const byHour = new Map<number, { order_count: number; revenue: number }>();
      daily.forEach((o) => {
        const h = new Date(o.created_at).getHours();
        const existing = byHour.get(h) || { order_count: 0, revenue: 0 };
        existing.order_count++;
        existing.revenue += Number(o.total);
        byHour.set(h, existing);
      });

      setHourlyData(
        Array.from({ length: 24 }, (_, i) => ({
          hour: i,
          order_count: byHour.get(i)?.order_count ?? 0,
          revenue: Math.round(byHour.get(i)?.revenue ?? 0),
        })).filter((h) => h.order_count > 0 || (h.hour >= 8 && h.hour <= 23))
      );
    }

    // Top items
    const { data: items } = await supabase
      .from("order_items")
      .select("quantity, price, menu_item:menu_items(name, restaurant_id)")
      .order("quantity", { ascending: false });

    if (items) {
      const byItem = new Map<string, { total_sold: number; total_revenue: number }>();
      items.forEach((oi: any) => {
        if (oi.menu_item?.restaurant_id !== restaurantId) return;
        const name = oi.menu_item?.name ?? "—";
        const existing = byItem.get(name) || { total_sold: 0, total_revenue: 0 };
        existing.total_sold += oi.quantity;
        existing.total_revenue += oi.quantity * Number(oi.price);
        byItem.set(name, existing);
      });

      setTopItems(
        Array.from(byItem.entries())
          .map(([item_name, d]) => ({
            item_name,
            total_sold: d.total_sold,
            total_revenue: Math.round(d.total_revenue),
          }))
          .sort((a, b) => b.total_sold - a.total_sold)
          .slice(0, 10)
      );
    }

    setLoading(false);
  }

  const stats = useMemo(() => {
    const totalRevenue = dailyData.reduce((s, d) => s + d.revenue, 0);
    const totalOrders = dailyData.reduce((s, d) => s + d.order_count, 0);
    const avgOrder = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
    const peakHour = hourlyData.reduce(
      (max, h) => (h.order_count > max.order_count ? h : max),
      { hour: 0, order_count: 0, revenue: 0 }
    );
    return { totalRevenue, totalOrders, avgOrder, peakHour: peakHour.hour };
  }, [dailyData, hourlyData]);

  if (!restaurantId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analitika</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const periodLabels = { today: "Danas", week: "7 dana", month: "30 dana" };
              const periodDaysMap = { today: 1, week: 7, month: 30 };
              exportAnalyticsPDF({
                title: "Analitika prodaje",
                period: periodLabels[period],
                periodDays: periodDaysMap[period],
                restaurant: restaurantName,
                summary: [
                  { label: "Ukupan promet", value: `${stats.totalRevenue.toLocaleString("sr-RS")} RSD` },
                  { label: "Narudzbine", value: stats.totalOrders.toString() },
                  { label: "Prosek", value: `${stats.avgOrder} RSD` },
                  { label: "Peak sat", value: `${stats.peakHour}:00` },
                ],
                dailyData: dailyData.map((d) => ({
                  day: d.day,
                  orders: d.order_count,
                  revenue: d.revenue,
                  avg: d.avg_order_value,
                })),
                topItems: topItems.map((t) => ({
                  name: t.item_name,
                  sold: t.total_sold,
                  revenue: t.total_revenue,
                })),
                hourlyData: hourlyData.map((h) => ({
                  hour: `${h.hour}:00 - ${h.hour}:59`,
                  orders: h.order_count,
                  revenue: h.revenue,
                })),
              });
            }}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <FileText size={16} />
            PDF
          </button>
          <button
            onClick={() => {
              downloadCSV(
                dailyData.map((d) => ({
                  Dan: d.day,
                  Narudzbine: d.order_count,
                  Promet: d.revenue,
                  Prosek: d.avg_order_value,
                })),
                `analitika-${period}-${new Date().toISOString().slice(0, 10)}`
              );
            }}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-gray-50"
          >
            <Download size={16} />
            CSV
          </button>
        </div>
        <div className="flex rounded-lg border border-border">
          {(
            [
              { value: "today", label: "Danas" },
              { value: "week", label: "7 dana" },
              { value: "month", label: "30 dana" },
            ] as const
          ).map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-4 py-2 text-sm font-medium transition ${
                period === p.value
                  ? "bg-brand text-white"
                  : "hover:bg-gray-50"
              } ${p.value === "today" ? "rounded-l-lg" : ""} ${
                p.value === "month" ? "rounded-r-lg" : ""
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <DollarSign size={16} />
            Ukupan promet
          </div>
          <div className="mt-1 text-2xl font-bold">
            {stats.totalRevenue.toLocaleString("sr-RS")} RSD
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <ShoppingCart size={16} />
            Narudžbine
          </div>
          <div className="mt-1 text-2xl font-bold">{stats.totalOrders}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <TrendingUp size={16} />
            Prosek narudžbine
          </div>
          <div className="mt-1 text-2xl font-bold">{stats.avgOrder} RSD</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Clock size={16} />
            Peak sat
          </div>
          <div className="mt-1 text-2xl font-bold">{stats.peakHour}:00</div>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-muted">Učitavanje podataka...</div>
      ) : (
        <div className="space-y-8">
          {/* Revenue chart */}
          <div className="rounded-xl border border-border bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold">Promet po danima</h2>
            {dailyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="day" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip
                    formatter={(v) => [`${Number(v).toLocaleString("sr-RS")} RSD`, "Promet"]}
                  />
                  <Bar dataKey="revenue" fill="#e63946" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-muted">Nema podataka za izabrani period</p>
            )}
          </div>

          {/* Orders count chart */}
          <div className="rounded-xl border border-border bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold">Broj narudžbina po danima</h2>
            {dailyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="day" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="order_count"
                    stroke="#457b9d"
                    strokeWidth={2}
                    name="Narudžbine"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-muted">Nema podataka</p>
            )}
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {/* Hourly distribution */}
            <div className="rounded-xl border border-border bg-white p-6">
              <h2 className="mb-4 text-lg font-semibold">Narudžbine po satima</h2>
              {hourlyData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={hourlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="hour" fontSize={12} tickFormatter={(h) => `${h}h`} />
                    <YAxis fontSize={12} />
                    <Tooltip
                      labelFormatter={(h) => `${h}:00 - ${h}:59`}
                      formatter={(v) => [Number(v), "Narudžbine"]}
                    />
                    <Bar dataKey="order_count" fill="#2a9d8f" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-muted">Nema podataka</p>
              )}
            </div>

            {/* Top items */}
            <div className="rounded-xl border border-border bg-white p-6">
              <h2 className="mb-4 text-lg font-semibold">Top 10 stavki</h2>
              {topItems.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={topItems.slice(0, 6)}
                        dataKey="total_sold"
                        nameKey="item_name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label={({ name }) => name}
                        fontSize={11}
                      >
                        {topItems.slice(0, 6).map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-4 space-y-2">
                    {topItems.map((item, i) => (
                      <div
                        key={item.item_name}
                        className="flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-muted">{i + 1}.</span>
                          <span className="font-medium">{item.item_name}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-muted">{item.total_sold} kom</span>
                          <span className="font-semibold">
                            {item.total_revenue.toLocaleString("sr-RS")} RSD
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-10 text-center text-muted">Nema podataka</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
