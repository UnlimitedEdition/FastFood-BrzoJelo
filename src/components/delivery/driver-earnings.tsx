"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { DriverEarning } from "@/lib/types/database";
import { DollarSign, Star, TrendingUp, Truck } from "lucide-react";

interface DriverEarningsProps {
  driverId: string;
}

export default function DriverEarnings({ driverId }: DriverEarningsProps) {
  const [earnings, setEarnings] = useState<DriverEarning[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [totalDeliveries, setTotalDeliveries] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const [{ data: earningsData }, { data: driverData }] = await Promise.all([
        supabase
          .from("driver_earnings")
          .select("*")
          .eq("driver_id", driverId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("drivers")
          .select("avg_rating, total_deliveries")
          .eq("id", driverId)
          .single(),
      ]);

      if (earningsData) setEarnings(earningsData as DriverEarning[]);
      if (driverData) {
        setAvgRating(Number(driverData.avg_rating) || 0);
        setTotalDeliveries(driverData.total_deliveries || 0);
      }
      setLoading(false);
    }
    load();
  }, [driverId, supabase]);

  if (loading) {
    return <div className="flex min-h-[40vh] items-center justify-center text-gray-400">Učitavanje...</div>;
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const todayEarnings = earnings.filter((e) => new Date(e.created_at) >= todayStart).reduce((sum, e) => sum + Number(e.amount), 0);
  const weekEarnings = earnings.filter((e) => new Date(e.created_at) >= weekStart).reduce((sum, e) => sum + Number(e.amount), 0);
  const monthEarnings = earnings.filter((e) => new Date(e.created_at) >= monthStart).reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <div className="min-h-screen bg-gray-900 p-4 text-white">
      <h2 className="text-xl font-bold mb-4">Moja zarada</h2>

      {/* Stats cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="rounded-xl bg-gray-800 p-4">
          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
            <DollarSign size={14} /> Danas
          </div>
          <div className="text-2xl font-bold text-green-400">{todayEarnings.toLocaleString("sr-RS")} RSD</div>
        </div>
        <div className="rounded-xl bg-gray-800 p-4">
          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
            <TrendingUp size={14} /> Ova nedelja
          </div>
          <div className="text-2xl font-bold text-blue-400">{weekEarnings.toLocaleString("sr-RS")} RSD</div>
        </div>
        <div className="rounded-xl bg-gray-800 p-4">
          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
            <DollarSign size={14} /> Ovaj mesec
          </div>
          <div className="text-2xl font-bold text-orange-400">{monthEarnings.toLocaleString("sr-RS")} RSD</div>
        </div>
        <div className="rounded-xl bg-gray-800 p-4">
          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
            <Star size={14} /> Ocena
          </div>
          <div className="text-2xl font-bold text-yellow-400">
            {avgRating > 0 ? avgRating.toFixed(1) : "—"} <span className="text-sm text-gray-500">/ 5</span>
          </div>
          <div className="text-xs text-gray-500">{totalDeliveries} dostava</div>
        </div>
      </div>

      {/* Recent earnings */}
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Poslednje dostave</h3>
      {earnings.length === 0 ? (
        <div className="py-10 text-center text-gray-500">
          <Truck size={32} className="mx-auto mb-2" />
          <p>Još nema dostava</p>
        </div>
      ) : (
        <div className="space-y-2">
          {earnings.map((e) => (
            <div key={e.id} className="flex items-center justify-between rounded-lg bg-gray-800 px-4 py-3">
              <div>
                <div className="text-sm font-medium">#{e.order_id.slice(0, 6)}</div>
                <div className="text-xs text-gray-500">
                  {new Date(e.created_at).toLocaleDateString("sr-RS", { day: "2-digit", month: "2-digit" })}{" "}
                  {new Date(e.created_at).toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <div className="text-green-400 font-bold">+{Number(e.amount).toLocaleString("sr-RS")} RSD</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
