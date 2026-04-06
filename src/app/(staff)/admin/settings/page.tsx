"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import type { Restaurant } from "@/lib/types/database";
import { Save, ChevronDown, Store, Clock, MapPin, Truck, Monitor, QrCode, Copy, Check } from "lucide-react";
import LocationPicker from "@/components/location-picker";
import type { StationConfig } from "@/lib/types/database";
import { getStationConfig, STATION_PRESETS } from "@/lib/station-presets";
import StationConfigSection from "@/components/station/station-config-section";
import { QRCodeSVG } from "qrcode.react";
import { generateTableToken } from "@/lib/table-token";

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
    days: number[];
  };
}

// Accordion section component
function Section({
  id,
  title,
  icon: Icon,
  openSection,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  icon: typeof Store;
  openSection: string;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}) {
  const isOpen = openSection === id;
  return (
    <div className="rounded-xl border border-border bg-white dark:bg-[#1e1e1e] dark:border-gray-700 overflow-hidden shadow-sm dark:shadow-none">
      <button
        type="button"
        onClick={() => onToggle(id)}
        className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-gray-50 dark:hover:bg-[#252525] transition"
      >
        <div className="flex items-center gap-3">
          <Icon size={20} className="text-brand" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
        </div>
        <ChevronDown
          size={20}
          className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="border-t border-border dark:border-gray-700 px-6 py-5">
          {children}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openSection, setOpenSection] = useState("basic");

  // Editable fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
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
  const [workDays, setWorkDays] = useState([1, 2, 3, 4, 5, 6, 0]);
  const [stationConfig, setStationConfig] = useState<StationConfig>(STATION_PRESETS[4]);

  // QR codes
  const [tableUrls, setTableUrls] = useState<{ table: number; url: string }[]>([]);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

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
        setSlug(data.slug);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Generate QR URLs when slug or tableCount changes
  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    async function generate() {
      const base = window.location.origin;
      const urls: { table: number; url: string }[] = [];
      for (let i = 1; i <= tableCount; i++) {
        const token = await generateTableToken(slug, i);
        urls.push({ table: i, url: `${base}/r/${slug}?table=${i}&token=${token}` });
      }
      setTableUrls(urls);
    }
    generate();
  }, [slug, tableCount]);

  async function handleSave() {
    if (!restaurant) return;
    setSaving(true);

    const settings: RestaurantSettings = {
      ...(restaurant.settings as RestaurantSettings),
      tableCount,
      minDeliveryOrder,
      deliveryRadius,
      stationConfig,
      workingHours: { open: openTime, close: closeTime, days: workDays },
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

    // Force full page reload so navigation picks up new station config
    setTimeout(() => window.location.reload(), 500);
  }

  function toggleSection(id: string) {
    setOpenSection(openSection === id ? "" : id);
  }

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard.writeText(text);
    setCopiedLink(label);
    setTimeout(() => setCopiedLink(null), 2000);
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

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900 dark:text-white">Podešavanja restorana</h1>

      <div className="space-y-3">

        {/* 1. Basic info */}
        <Section id="basic" title="Osnovni podaci" icon={Store} openSection={openSection} onToggle={toggleSection}>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Naziv restorana</label>
              <input value={name} onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Adresa</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Npr. Knez Mihailova 10, Beograd"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Telefon</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="011/123-4567"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
            </div>
          </div>
        </Section>

        {/* 2. Working hours */}
        <Section id="hours" title="Radno vreme" icon={Clock} openSection={openSection} onToggle={toggleSection}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Otvaranje</label>
                <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full rounded-lg border border-border px-4 py-2" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Zatvaranje</label>
                <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full rounded-lg border border-border px-4 py-2" />
              </div>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Radni dani</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                  <button key={day} type="button" onClick={() => toggleDay(day)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      workDays.includes(day) ? "bg-brand text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}>
                    {DAY_NAMES[day]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* 3. Location */}
        <Section id="location" title="Lokacija restorana" icon={MapPin} openSection={openSection} onToggle={toggleSection}>
          <LocationPicker
            lat={lat ? parseFloat(lat) : null}
            lng={lng ? parseFloat(lng) : null}
            radius={geofenceRadius}
            onLocationChange={(newLat, newLng) => { setLat(newLat.toString()); setLng(newLng.toString()); }}
            onRadiusChange={setGeofenceRadius}
          />
        </Section>

        {/* 4. Tables & QR */}
        <Section id="tables" title="Stolovi i QR kodovi" icon={QrCode} openSection={openSection} onToggle={toggleSection}>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Broj stolova</label>
              <input type="number" value={tableCount}
                onChange={(e) => setTableCount(parseInt(e.target.value) || 1)}
                min={1} max={200}
                className="w-full rounded-lg border border-border px-4 py-2" />
            </div>

            <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
              Svaki QR kod sadrži potpisani token — mušterija ne može da menja broj stola u URL-u.
            </div>

            {tableUrls.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{tableUrls.length} QR kodova</span>
                  <button onClick={() => window.print()}
                    className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                    Štampaj sve
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 print:grid-cols-4">
                  {tableUrls.map(({ table, url }) => (
                    <div key={table} className="flex flex-col items-center rounded-xl border border-border bg-white p-4 text-center">
                      <QRCodeSVG value={url} size={120} level="M" includeMargin />
                      <p className="mt-2 text-sm font-bold">Sto #{table}</p>
                      <p className="text-xs text-muted">Skeniraj za meni</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Section>

        {/* 5. Delivery */}
        <Section id="delivery" title="Dostava" icon={Truck} openSection={openSection} onToggle={toggleSection}>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Minimalna narudžbina za dostavu (RSD)</label>
              <input type="number" value={minDeliveryOrder}
                onChange={(e) => setMinDeliveryOrder(parseInt(e.target.value) || 0)}
                min={0} step={100}
                className="w-full rounded-lg border border-border px-4 py-2" />
              <p className="mt-1 text-xs text-muted">0 = bez minimuma</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Maksimalni radijus dostave (km)</label>
              <input type="number" value={deliveryRadius}
                onChange={(e) => setDeliveryRadius(parseInt(e.target.value) || 1)}
                min={1} max={50}
                className="w-full rounded-lg border border-border px-4 py-2" />
            </div>
          </div>
        </Section>

        {/* 6. Station config */}
        <Section id="stations" title="Raspored stanica (monitora)" icon={Monitor} openSection={openSection} onToggle={toggleSection}>
          <StationConfigSection value={stationConfig} onChange={setStationConfig} />

          {/* Full station links */}
          {stationConfig.mode < 4 && baseUrl && (
            <div className="mt-4 space-y-2">
              <h4 className="text-sm font-semibold text-gray-600">Linkovi za monitore:</h4>
              {stationConfig.stations.map((station, idx) => {
                const fullUrl = `${baseUrl}/station/${idx + 1}`;
                const linkKey = `station-${idx}`;
                return (
                  <div key={station.id} className="flex items-center gap-2 rounded-lg border border-border bg-gray-50 px-3 py-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{station.label}</p>
                      <a href={fullUrl} target="_blank" className="block truncate text-xs text-blue-600 hover:underline">
                        {fullUrl}
                      </a>
                    </div>
                    <button
                      onClick={() => copyToClipboard(fullUrl, linkKey)}
                      className="shrink-0 rounded-lg border border-border p-2 hover:bg-gray-100"
                      title="Kopiraj link"
                    >
                      {copiedLink === linkKey ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* Save button - always visible */}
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
