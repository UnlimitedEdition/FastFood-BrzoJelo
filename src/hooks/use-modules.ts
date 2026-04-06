"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ModuleKey } from "@/lib/types/database";

interface UseModulesResult {
  modules: ModuleKey[];
  hasModule: (key: ModuleKey) => boolean;
  loading: boolean;
}

export function useModules(restaurantId: string | null): UseModulesResult {
  const [modules, setModules] = useState<ModuleKey[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!restaurantId) {
      setLoading(false);
      return;
    }

    async function load() {
      const { data } = await supabase
        .from("restaurant_modules")
        .select("module_key")
        .eq("restaurant_id", restaurantId!)
        .eq("enabled", true);

      if (data) {
        setModules(data.map((d) => d.module_key as ModuleKey));
      }
      setLoading(false);
    }

    load();
  }, [restaurantId, supabase]);

  const hasModule = useCallback(
    (key: ModuleKey) => modules.includes(key),
    [modules]
  );

  return { modules, hasModule, loading };
}

// Hook that loads restaurantId from admin auth first, then modules
export function useModulesForAdmin(): UseModulesResult & { restaurantId: string | null } {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [modules, setModules] = useState<ModuleKey[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id")
        .eq("owner_id", user.id)
        .single();

      if (!restaurant) {
        setLoading(false);
        return;
      }

      setRestaurantId(restaurant.id);

      const { data: mods } = await supabase
        .from("restaurant_modules")
        .select("module_key")
        .eq("restaurant_id", restaurant.id)
        .eq("enabled", true);

      if (mods) {
        setModules(mods.map((d) => d.module_key as ModuleKey));
      }
      setLoading(false);
    }

    load();
  }, [supabase]);

  const hasModule = useCallback(
    (key: ModuleKey) => modules.includes(key),
    [modules]
  );

  return { modules, hasModule, loading, restaurantId };
}
