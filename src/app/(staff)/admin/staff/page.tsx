"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hashPin } from "@/lib/pin-hash";
import { useToast } from "@/components/toast";
import type { StaffPin } from "@/lib/types/database";
import { Plus, Trash2, Save, ChefHat, HandPlatter, ToggleLeft, ToggleRight } from "lucide-react";

import ModuleGate from "@/components/module-gate";

export default function StaffPage() {
  return (
    <ModuleGate moduleKey="staff_management">
      <StaffContent />
    </ModuleGate>
  );
}

function StaffContent() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Partial<StaffPin & { pin_plain?: string }> | null>(null);

  const supabase = createClient();
  const { showToast } = useToast();

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("id")
      .eq("owner_id", user.id)
      .single();

    if (!restaurant) { setLoading(false); return; }
    setRestaurantId(restaurant.id);

    const { data } = await supabase
      .from("staff_pins")
      .select("id, restaurant_id, role, name, active, created_at")
      .eq("restaurant_id", restaurant.id)
      .order("role, name");

    if (data) setStaff(data as unknown as StaffPin[]);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function saveStaff() {
    if (!editing || !restaurantId) return;
    if (!editing.name?.trim()) { showToast("Ime je obavezno", "warning"); return; }
    if (!editing.pin_plain?.trim() && !editing.id) { showToast("PIN je obavezan", "warning"); return; }
    if (editing.pin_plain && editing.pin_plain.length < 4) { showToast("PIN mora imati najmanje 4 cifre", "warning"); return; }
    setSaving(true);

    const payload: any = {
      restaurant_id: restaurantId,
      name: editing.name.trim(),
      role: editing.role || "kitchen",
      active: editing.active ?? true,
    };

    // Hash PIN before saving
    if (editing.pin_plain?.trim()) {
      payload.pin_hash = await hashPin(editing.pin_plain.trim());
    }

    if (editing.id) {
      const { error } = await supabase.from("staff_pins").update(payload).eq("id", editing.id);
      if (error) {
        showToast(`Greška: ${error.message}`, "error");
        setSaving(false);
        return;
      }
    } else {
      const { error } = await supabase.from("staff_pins").insert(payload);
      if (error) {
        showToast(`Greška: ${error.message}`, "error");
        setSaving(false);
        return;
      }
    }

    showToast("Osoblje sačuvano!", "success");
    setEditing(null);
    await loadData();
    setSaving(false);
  }

  async function toggleActive(s: StaffPin) {
    await supabase.from("staff_pins").update({ active: !s.active }).eq("id", s.id);
    await loadData();
  }

  async function deleteStaff(id: string) {
    if (!confirm("Obrisati pristup?")) return;
    await supabase.from("staff_pins").delete().eq("id", id);
    await loadData();
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Ucitavanje...</div>
      </div>
    );
  }

  const kitchenStaff = staff.filter(s => s.role === "kitchen");
  const receptionStaff = staff.filter(s => s.role === "reception");

  const roleIcon = (role: string) => role === "kitchen" ? ChefHat : HandPlatter;
  const roleLabel = (role: string) => role === "kitchen" ? "Kuhinja" : "Recepcija";
  const roleColor = (role: string) => role === "kitchen" ? "orange" : "purple";

  function renderStaffList(items: StaffPin[], roleName: string) {
    return (
      <div className="space-y-3">
        {items.map((s) => {
          const Icon = roleIcon(s.role);
          return (
            <div
              key={s.id}
              className={`flex items-center justify-between rounded-xl border bg-white p-4 ${
                s.active ? "border-border" : "border-gray-200 opacity-60"
              }`}
            >
              <div className="flex items-center gap-4">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full ${
                  s.active ? `bg-${roleColor(s.role)}-100 text-${roleColor(s.role)}-600` : "bg-gray-100 text-gray-400"
                }`}>
                  <Icon size={22} />
                </div>
                <div>
                  <h3 className="font-semibold">{s.name}</h3>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    s.role === "kitchen" ? "bg-orange-100 text-orange-700" : "bg-purple-100 text-purple-700"
                  }`}>
                    {roleLabel(s.role)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(s)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    s.active ? "bg-green-50 text-green-700 hover:bg-green-100" : "bg-gray-50 text-gray-500 hover:bg-gray-100"
                  }`}
                >
                  {s.active ? <><ToggleRight size={18} /> Aktivan</> : <><ToggleLeft size={18} /> Neaktivan</>}
                </button>
                <button
                  onClick={() => setEditing({ ...s, pin_plain: "" })}
                  className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50"
                >
                  Izmeni
                </button>
                <button
                  onClick={() => deleteStaff(s.id)}
                  className="rounded-lg border border-red-200 p-2 text-red-500 hover:bg-red-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
        {items.length === 0 && (
          <p className="py-6 text-center text-muted text-sm">
            Nema {roleName.toLowerCase()} osoblja. Dodajte klikom na dugme iznad.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Osoblje</h1>
          <p className="mt-1 text-sm text-muted">
            PIN pristup za kuhinjsko i recepcijsko osoblje
          </p>
        </div>
        <button
          onClick={() => setEditing({ name: "", pin_plain: "", role: "kitchen", active: true })}
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={18} />
          Novo osoblje
        </button>
      </div>

      {/* Kitchen staff */}
      <div className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <ChefHat size={20} className="text-orange-500" />
          Kuhinja ({kitchenStaff.length})
        </h2>
        {renderStaffList(kitchenStaff, "Kuhinja")}
      </div>

      {/* Reception staff */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <HandPlatter size={20} className="text-purple-500" />
          Recepcija ({receptionStaff.length})
        </h2>
        {renderStaffList(receptionStaff, "Recepcija")}
      </div>

      {/* Edit/Add modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">
              {editing.id ? "Izmeni osoblje" : "Novo osoblje"}
            </h3>
            <div className="space-y-3">
              <input
                value={editing.name || ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Ime (npr. Marko - kuhinja)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <div>
                <label className="mb-1 block text-sm font-medium">Pozicija</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, role: "kitchen" })}
                    className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                      editing.role === "kitchen" ? "border-orange-500 bg-orange-50 text-orange-700" : "border-border hover:bg-gray-50"
                    }`}
                  >
                    🍳 Kuhinja
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, role: "reception" })}
                    className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                      editing.role === "reception" ? "border-purple-500 bg-purple-50 text-purple-700" : "border-border hover:bg-gray-50"
                    }`}
                  >
                    🏪 Recepcija
                  </button>
                </div>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={editing.pin_plain || ""}
                onChange={(e) => setEditing({ ...editing, pin_plain: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                placeholder={editing.id ? "Novi PIN (ostavi prazno ako ne menjas)" : "PIN (4-6 cifara)"}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.active ?? true}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-brand focus:ring-brand"
                />
                Aktivan (moze pristupiti)
              </label>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setEditing(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkazi
              </button>
              <button
                onClick={saveStaff}
                disabled={saving}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-50"
              >
                <Save size={16} className="mr-1 inline" />
                Sacuvaj
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
