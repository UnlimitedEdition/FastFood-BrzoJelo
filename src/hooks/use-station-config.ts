"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getStationConfig } from "@/lib/station-presets";
import type { StationConfig } from "@/lib/types/database";

export function useStationConfig(restaurantId: string | null) {
  const [config, setConfig] = useState<StationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }

    async function load() {
      const { data } = await supabase
        .from("restaurants")
        .select("settings")
        .eq("id", restaurantId!)
        .single();

      if (data) {
        setConfig(getStationConfig(data.settings as Record<string, unknown>));
      }
      setLoading(false);
    }

    load();
  }, [restaurantId, supabase]);

  return { config, loading };
}

export function useStationConfigByOwner() {
  const [config, setConfig] = useState<StationConfig | null>(null);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("restaurants")
        .select("id, settings")
        .eq("owner_id", user.id)
        .single();

      if (data) {
        setRestaurantId(data.id);
        setConfig(getStationConfig(data.settings as Record<string, unknown>));
      }
      setLoading(false);
    }

    load();
  }, [supabase]);

  return { config, restaurantId, loading };
}
