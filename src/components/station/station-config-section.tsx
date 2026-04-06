"use client";

import type { StationConfig } from "@/lib/types/database";
import { STATION_PRESETS, VIEW_LABELS, VIEW_ICONS } from "@/lib/station-presets";
import { Monitor } from "lucide-react";

interface StationConfigSectionProps {
  value: StationConfig;
  onChange: (config: StationConfig) => void;
}

const MODE_DESCRIPTIONS: Record<number, string> = {
  1: "Jedna osoba radi sve — narudžbine, kuhinja, recepcija i dostava na jednom ekranu.",
  2: "Kuhinja na jednom ekranu, sve ostalo na drugom.",
  3: "Kuhinja, narudžbine+recepcija i dostava — svako na svom ekranu.",
  4: "Svaki prikaz na posebnom ekranu. Potpuna podela posla.",
};

export default function StationConfigSection({ value, onChange }: StationConfigSectionProps) {
  function selectMode(mode: 1 | 2 | 3 | 4) {
    onChange(STATION_PRESETS[mode]);
  }

  return (
    <section className="rounded-xl border border-border bg-white p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <Monitor size={20} />
        Raspored stanica (monitora)
      </h2>
      <p className="mb-4 text-sm text-muted">
        Koliko monitora/ekrana koristite? Sistem prilagođava prikaze prema vašem izboru.
      </p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([1, 2, 3, 4] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => selectMode(mode)}
            className={`rounded-xl border-2 p-4 text-left transition ${
              value.mode === mode
                ? "border-brand bg-orange-50"
                : "border-border hover:border-gray-300"
            }`}
          >
            <div className="mb-2 flex items-center gap-2">
              <div className={`flex items-center gap-1 ${value.mode === mode ? "text-brand" : "text-gray-400"}`}>
                {Array.from({ length: mode }).map((_, i) => (
                  <Monitor key={i} size={16} />
                ))}
              </div>
            </div>
            <div className="text-lg font-bold">
              {mode} {mode === 1 ? "monitor" : "monitora"}
            </div>
            <div className="mt-1 text-xs text-muted">
              {mode === 1 ? "Mikro" : mode === 2 ? "Mala radnja" : mode === 3 ? "Srednja" : "Velika"}
            </div>
          </button>
        ))}
      </div>

      {/* Description */}
      <div className="mt-4 rounded-lg bg-gray-50 p-4">
        <p className="text-sm text-gray-600">{MODE_DESCRIPTIONS[value.mode]}</p>
      </div>

      {/* Station breakdown */}
      <div className="mt-4 space-y-2">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Raspored:</h3>
        {value.stations.map((station, idx) => (
          <div
            key={station.id}
            className="flex items-center gap-3 rounded-lg border border-border px-4 py-3"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {idx + 1}
            </div>
            <div className="flex-1">
              <div className="font-semibold">{station.label}</div>
              <div className="flex flex-wrap gap-1 mt-1">
                {station.views.map((view) => (
                  <span
                    key={view}
                    className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium"
                  >
                    {VIEW_ICONS[view]} {VIEW_LABELS[view]}
                  </span>
                ))}
              </div>
            </div>
            <div className="text-xs text-muted">
              {station.auth === "admin" ? "Admin login" : station.auth === "pin_kitchen" ? "PIN kuhinja" : station.auth === "pin_reception" ? "PIN recepcija" : station.auth === "pin_driver" ? "PIN vozač" : "Bilo koji PIN"}
            </div>
          </div>
        ))}
      </div>

      {/* Quick link hint */}
      {value.mode < 4 && (
        <div className="mt-4 rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
          Nakon čuvanja, otvorite <strong>/station/1</strong>
          {value.stations.length > 1 && <>, <strong>/station/2</strong></>}
          {value.stations.length > 2 && <>, <strong>/station/3</strong></>}
          {" "}na odgovarajućim monitorima. Linkovi su dostupni i u navigaciji.
        </div>
      )}
    </section>
  );
}
