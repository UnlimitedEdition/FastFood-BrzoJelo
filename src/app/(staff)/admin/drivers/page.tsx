"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hashPin } from "@/lib/pin-hash";
import { useToast } from "@/components/toast";
import type { Driver } from "@/lib/types/database";
import { Plus, Trash2, Save, Truck, Phone, ToggleLeft, ToggleRight } from "lucide-react";

import ModuleGate from "@/components/module-gate";

export default function DriversPage() {
  return (
    <ModuleGate moduleKey="delivery_basic">
      <DriversContent />
    </ModuleGate>
  );
}

function DriversContent() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Partial<Driver> & { pin_plain?: string } | null>(null);
  const { showToast } = useToast();

  const supabase = createClient();

  async function loadData() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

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

    const { data } = await supabase
      .from("drivers")
      .select("id, restaurant_id, name, phone, active, avg_rating, total_deliveries, earnings_per_delivery")
      .eq("restaurant_id", restaurant.id)
      .order("name");

    if (data) setDrivers(data as unknown as Driver[]);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveDriver() {
    if (!editing || !restaurantId) return;
    if (!editing.name?.trim() || !editing.phone?.trim()) {
      showToast("Ime i telefon su obavezni", "warning");
      return;
    }
    // PIN required for new driver, optional for edit
    if (!editing.id && !editing.pin_plain?.trim()) {
      showToast("PIN je obavezan", "warning");
      return;
    }
    if (editing.pin_plain && editing.pin_plain.trim().length < 4) {
      showToast("PIN mora imati najmanje 4 cifre", "warning");
      return;
    }
    setSaving(true);

    const payload: Record<string, unknown> = {
      restaurant_id: restaurantId,
      name: editing.name.trim(),
      phone: editing.phone.trim(),
      active: editing.active ?? true,
    };

    // Only hash and save PIN if user entered a new one
    if (editing.pin_plain?.trim()) {
      payload.pin = await hashPin(editing.pin_plain.trim());
    }

    if (editing.id) {
      await supabase.from("drivers").update(payload).eq("id", editing.id);
    } else {
      await supabase.from("drivers").insert(payload);
    }

    setEditing(null);
    await loadData();
    setSaving(false);
  }

  async function toggleActive(driver: Driver) {
    await supabase
      .from("drivers")
      .update({ active: !driver.active })
      .eq("id", driver.id);
    await loadData();
  }

  async function deleteDriver(id: string) {
    if (!confirm("Obrisati dostavljača?")) return;
    await supabase.from("drivers").delete().eq("id", id);
    await loadData();
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  const activeCount = drivers.filter((d) => d.active).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dostavljači</h1>
          <p className="mt-1 text-sm text-muted">
            {activeCount} aktivnih od {drivers.length} ukupno
          </p>
        </div>
        <button
          onClick={() =>
            setEditing({ name: "", phone: "", pin_plain: "", active: true })
          }
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={18} />
          Novi dostavljač
        </button>
      </div>

      <div className="space-y-3">
        {drivers.map((driver) => (
          <div
            key={driver.id}
            className={`flex items-center justify-between rounded-xl border bg-white p-4 ${
              driver.active ? "border-border" : "border-gray-200 opacity-60"
            }`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full ${
                  driver.active
                    ? "bg-green-100 text-green-600"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                <Truck size={22} />
              </div>
              <div>
                <h3 className="font-semibold">{driver.name}</h3>
                <a
                  href={`tel:${driver.phone}`}
                  className="flex items-center gap-1 text-sm text-muted hover:text-brand"
                >
                  <Phone size={13} />
                  {driver.phone}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleActive(driver)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  driver.active
                    ? "bg-green-50 text-green-700 hover:bg-green-100"
                    : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                }`}
                title={driver.active ? "Deaktiviraj" : "Aktiviraj"}
              >
                {driver.active ? (
                  <>
                    <ToggleRight size={18} />
                    Aktivan
                  </>
                ) : (
                  <>
                    <ToggleLeft size={18} />
                    Neaktivan
                  </>
                )}
              </button>
              <button
                onClick={() => setEditing({ ...driver, pin_plain: "" })}
                className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50"
              >
                Izmeni
              </button>
              <button
                onClick={() => deleteDriver(driver.id)}
                className="rounded-lg border border-red-200 p-2 text-red-500 hover:bg-red-50"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}

        {drivers.length === 0 && (
          <div className="py-20 text-center text-muted">
            Nema dostavljača. Dodajte prvog klikom na &quot;Novi dostavljač&quot;.
          </div>
        )}
      </div>

      {/* Edit/Add modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">
              {editing.id ? "Izmeni dostavljača" : "Novi dostavljač"}
            </h3>
            <div className="space-y-3">
              <input
                value={editing.name || ""}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
                placeholder="Ime i prezime"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <input
                type="tel"
                value={editing.phone || ""}
                onChange={(e) =>
                  setEditing({ ...editing, phone: e.target.value })
                }
                placeholder="Broj telefona (npr. 0641234567)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                value={editing.pin_plain || ""}
                onChange={(e) =>
                  setEditing({ ...editing, pin_plain: e.target.value.replace(/\D/g, "").slice(0, 6) })
                }
                placeholder={editing.id ? "Novi PIN (ostavi prazno ako ne menjas)" : "PIN (4-6 cifara)"}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.active ?? true}
                  onChange={(e) =>
                    setEditing({ ...editing, active: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border text-brand focus:ring-brand"
                />
                Aktivan (može primati dostave)
              </label>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setEditing(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkaži
              </button>
              <button
                onClick={saveDriver}
                disabled={saving}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-50"
              >
                <Save size={16} className="mr-1 inline" />
                Sačuvaj
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
