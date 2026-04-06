"use client";

import { use, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getStaffSession } from "@/lib/staff-auth";
import { getStationConfig, STATION_PRESETS } from "@/lib/station-presets";
import type { StationConfig } from "@/lib/types/database";
import StationAuthGate from "@/components/station/station-auth-gate";
import StationTabs from "@/components/station/station-tabs";

function useStationConfigUniversal() {
  const [config, setConfig] = useState<StationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      let restaurantId: string | null = null;

      // 1. Try admin auth
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("restaurants")
          .select("id, settings")
          .eq("owner_id", user.id)
          .single();
        if (data) {
          setConfig(getStationConfig(data.settings as Record<string, unknown>));
          setLoading(false);
          return;
        }
      }

      // 2. Try staff PIN session
      const staffSession = getStaffSession();
      if (staffSession) {
        restaurantId = staffSession.restaurantId;
      }

      // 3. Try driver localStorage
      if (!restaurantId) {
        const saved = localStorage.getItem("brzojelo-driver");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            restaurantId = parsed.restaurantId;
          } catch { /* ignore */ }
        }
      }

      // Load config by restaurant ID
      if (restaurantId) {
        const { data } = await supabase
          .from("restaurants")
          .select("settings")
          .eq("id", restaurantId)
          .single();
        if (data) {
          setConfig(getStationConfig(data.settings as Record<string, unknown>));
          setLoading(false);
          return;
        }
      }

      // Fallback to mode 4
      setConfig(STATION_PRESETS[4]);
      setLoading(false);
    }

    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { config, loading };
}

export default function StationPage({ params }: { params: Promise<{ stationIndex: string }> }) {
  const { stationIndex } = use(params);
  const idx = parseInt(stationIndex) - 1;
  const { config, loading } = useStationConfigUniversal();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-lg text-gray-400">Učitavanje konfiguracije...</div>
      </div>
    );
  }

  const stationConfig = config ?? STATION_PRESETS[4];
  const station = stationConfig.stations[idx];

  if (!station) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 text-white">
        <div className="text-5xl mb-4">⚠️</div>
        <h1 className="text-2xl font-bold mb-2">Stanica nije konfigurisana</h1>
        <p className="text-gray-400 mb-6">
          Režim rada: {stationConfig.mode} {stationConfig.mode === 1 ? "monitor" : "monitora"} — ova stanica ne postoji.
        </p>
        <div className="flex gap-3">
          {stationConfig.stations.map((s, i) => (
            <a
              key={s.id}
              href={`/station/${i + 1}`}
              className="rounded-lg bg-gray-800 px-4 py-2 text-sm hover:bg-gray-700"
            >
              {s.label}
            </a>
          ))}
        </div>
      </div>
    );
  }

  return (
    <StationAuthGate auth={station.auth}>
      {(restaurantId, restaurantName) => (
        <StationTabs
          views={station.views}
          restaurantId={restaurantId}
          restaurantName={restaurantName}
        />
      )}
    </StationAuthGate>
  );
}
