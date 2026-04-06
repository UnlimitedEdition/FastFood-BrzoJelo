"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import type { Restaurant } from "@/lib/types/database";
import { Save, MapPin, Clock, Truck } from "lucide-react";
import type { StationConfig } from "@/lib/types/database";
import { getStationConfig, STATION_PRESETS } from "@/lib/station-presets";
import StationConfigSection from "@/components/station/station-config-section";

interface RestaurantSettings {
  tableCount?: number;
  rsdPerPoint?: number;
  rewardThreshold?: number;
  minDeliveryOrder?: number;
  deliveryRadius?: number;
  stationConfig?: StationConfig;
  workingHours?: {
    open: string;
    close: string;
    days: number[];  // 0=Sunday, 1=Monday, etc.
  };
}

export default function SettingsPage() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editable fields
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [lat, setLat] = useState<string>("");
  const [lng, setLng] = useState<string>("");
  const [geofenceRadius, setGeofenceRadius] = useState(50);
  const [tableCount, setTableCount] = useState(20);
  const [minDeliveryOrder, setMinDeliveryOrder] = useState(0);
  const [deliveryRadius, setDeliveryRadius] = useState(5);
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("23:00");
  const [workDays, setWorkDays] = useState([1, 2, 3, 4, 5, 6, 0]); // Mon-Sun
  const [stationConfig, setStationConfig] = useState<StationConfig>(STATION_PRESETS[4]);

  const supabase = createClient();
  const { showToast } = useToast();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("restaurants")
        .select("*")
        .eq("owner_id", user.id)
        .single();
      if (data) {
        setRestaurant(data);
        setName(data.name);
        setAddress(data.address || "");
        setPhone(data.phone || "");
        setLat(data.lat?.toString() || "");
        setLng(data.lng?.toString() || "");
        setGeofenceRadius(data.geofence_radius || 50);

        const s = data.settings as RestaurantSettings;
        setTableCount(s?.tableCount || 20);
        setMinDeliveryOrder(s?.minDeliveryOrder || 0);
        setDeliveryRadius(s?.deliveryRadius || 5);
        if (s?.workingHours) {
          setOpenTime(s.workingHours.open || "08:00");
          setCloseTime(s.workingHours.close || "23:00");
          setWorkDays(s.workingHours.days || [1, 2, 3, 4, 5, 6, 0]);
        }
        setStationConfig(getStationConfig(data.settings as Record<string, unknown>));
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSave() {
    if (!restaurant) return;
    setSaving(true);

    const settings: RestaurantSettings = {
      ...(restaurant.settings as RestaurantSettings),
      tableCount,
      minDeliveryOrder,
      deliveryRadius,
      stationConfig,
      workingHours: {
        open: openTime,
        close: closeTime,
        days: workDays,
      },
    };

    await supabase
      .from("restaurants")
      .update({
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        lat: lat ? parseFloat(lat) : null,
        lng: lng ? parseFloat(lng) : null,
        geofence_radius: geofenceRadius,
        settings,
      })
      .eq("id", restaurant.id);

    setSaving(false);
    showToast("Podešavanja sačuvana!");
  }

  const DAY_NAMES = ["Ned", "Pon", "Uto", "Sre", "Čet", "Pet", "Sub"];

  function toggleDay(day: number) {
    setWorkDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Podešavanja restorana</h1>

      <div className="space-y-6">
        {/* Basic info */}
        <section className="rounded-xl border border-border bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">Osnovni podaci</h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Naziv restorana</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Adresa</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Npr. Knez Mihailova 10, Beograd"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Telefon</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="011/123-4567"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Working hours */}
        <section className="rounded-xl border border-border bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <Clock size={20} />
            Radno vreme
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Otvaranje</label>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full rounded-lg border border-border px-4 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Zatvaranje</label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full rounded-lg border border-border px-4 py-2"
                />
              </div>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Radni dani</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      workDays.includes(day)
                        ? "bg-brand text-white"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                  >
                    {DAY_NAMES[day]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Location & Geofence */}
        <section className="rounded-xl border border-border bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <MapPin size={20} />
            Lokacija i geofence
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Latitude</label>
                <input
                  type="text"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="44.8176"
                  className="w-full rounded-lg border border-border px-4 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Longitude</label>
                <input
                  type="text"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="20.4569"
                  className="w-full rounded-lg border border-border px-4 py-2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                Geofence radijus (m) — za prepoznavanje "u lokalu"
              </label>
              <input
                type="number"
                value={geofenceRadius}
                onChange={(e) => setGeofenceRadius(parseInt(e.target.value) || 50)}
                min={10}
                max={500}
                className="w-full rounded-lg border border-border px-4 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Broj stolova</label>
              <input
                type="number"
                value={tableCount}
                onChange={(e) => setTableCount(parseInt(e.target.value) || 1)}
                min={1}
                max={200}
                className="w-full rounded-lg border border-border px-4 py-2"
              />
            </div>
          </div>
        </section>

        {/* Delivery */}
        <section className="rounded-xl border border-border bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <Truck size={20} />
            Dostava
          </h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Minimalna narudžbina za dostavu (RSD)
              </label>
              <input
                type="number"
                value={minDeliveryOrder}
                onChange={(e) => setMinDeliveryOrder(parseInt(e.target.value) || 0)}
                min={0}
                step={100}
                className="w-full rounded-lg border border-border px-4 py-2"
              />
              <p className="mt-1 text-xs text-muted">0 = bez minimuma</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                Maksimalni radijus dostave (km)
              </label>
              <input
                type="number"
                value={deliveryRadius}
                onChange={(e) => setDeliveryRadius(parseInt(e.target.value) || 1)}
                min={1}
                max={50}
                className="w-full rounded-lg border border-border px-4 py-2"
              />
            </div>
          </div>
        </section>

        {/* Station config */}
        <StationConfigSection value={stationConfig} onChange={setStationConfig} />

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-50"
        >
          <Save size={18} />
          {saving ? "Čuvanje..." : "Sačuvaj podešavanja"}
        </button>
      </div>
    </div>
  );
}
