"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import OrdersPanel from "@/components/station/orders-panel";

export default function OrdersPage() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("BrzoJelo");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const supabase = createClient();

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/admin/login");
        return;
      }
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, name")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) {
        setRestaurantId(restaurant.id);
        setRestaurantName(restaurant.name);
      }
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  if (!restaurantId) return null;

  return <OrdersPanel restaurantId={restaurantId} restaurantName={restaurantName} />;
}
