import type { StationConfig } from "@/lib/types/database";

export const STATION_PRESETS: Record<1 | 2 | 3 | 4, StationConfig> = {
  1: {
    mode: 1,
    stations: [
      {
        id: "station-1",
        label: "Sve u jednom",
        views: ["orders", "kitchen", "pickup", "driver"],
        auth: "admin",
      },
    ],
  },
  2: {
    mode: 2,
    stations: [
      {
        id: "station-1",
        label: "Kuhinja",
        views: ["kitchen"],
        auth: "pin_kitchen",
      },
      {
        id: "station-2",
        label: "Narudžbine & Recepcija",
        views: ["orders", "pickup", "driver"],
        auth: "admin",
      },
    ],
  },
  3: {
    mode: 3,
    stations: [
      {
        id: "station-1",
        label: "Kuhinja",
        views: ["kitchen"],
        auth: "pin_kitchen",
      },
      {
        id: "station-2",
        label: "Narudžbine & Recepcija",
        views: ["orders", "pickup"],
        auth: "admin",
      },
      {
        id: "station-3",
        label: "Dostava",
        views: ["driver"],
        auth: "pin_driver",
      },
    ],
  },
  4: {
    mode: 4,
    stations: [
      {
        id: "station-1",
        label: "Kuhinja",
        views: ["kitchen"],
        auth: "pin_kitchen",
      },
      {
        id: "station-2",
        label: "Narudžbine",
        views: ["orders"],
        auth: "admin",
      },
      {
        id: "station-3",
        label: "Recepcija",
        views: ["pickup"],
        auth: "pin_reception",
      },
      {
        id: "station-4",
        label: "Dostava",
        views: ["driver"],
        auth: "pin_driver",
      },
    ],
  },
};

export const VIEW_LABELS: Record<string, string> = {
  kitchen: "Kuhinja",
  orders: "Narudžbine",
  pickup: "Recepcija",
  driver: "Dostava",
};

export const VIEW_ICONS: Record<string, string> = {
  kitchen: "🍳",
  orders: "📋",
  pickup: "🏪",
  driver: "🛵",
};

export function getStationConfig(settings: Record<string, unknown> | null | undefined): StationConfig {
  if (settings?.stationConfig) {
    const config = settings.stationConfig as StationConfig;
    if (config.mode >= 1 && config.mode <= 4 && config.stations?.length) {
      return config;
    }
  }
  return STATION_PRESETS[4];
}
