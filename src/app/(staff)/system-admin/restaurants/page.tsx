"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import { Plus, Trash2, Save, Store, ExternalLink, Settings2 } from "lucide-react";
import Link from "next/link";
import type { ModuleKey, RestaurantModule } from "@/lib/types/database";
import { ALL_MODULES } from "@/lib/types/database";

interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  owner_id: string;
  created_at: string;
}

export default function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<RestaurantRow> & { owner_email?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [modulesFor, setModulesFor] = useState<RestaurantRow | null>(null);
  const [moduleStates, setModuleStates] = useState<Record<ModuleKey, boolean>>({} as Record<ModuleKey, boolean>);
  const [savingModules, setSavingModules] = useState(false);
  const { showToast } = useToast();
  const supabase = createClient();

  async function loadData() {
    const { data } = await supabase.from("restaurants").select("*").order("created_at", { ascending: false });
    if (data) setRestaurants(data);
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  async function openModules(restaurant: RestaurantRow) {
    setModulesFor(restaurant);

    // Load current modules for this restaurant
    const { data } = await supabase
      .from("restaurant_modules")
      .select("module_key, enabled")
      .eq("restaurant_id", restaurant.id);

    const states: Record<string, boolean> = {};
    ALL_MODULES.forEach((m) => { states[m.key] = false; });
    if (data) {
      data.forEach((row) => {
        states[row.module_key] = row.enabled;
      });
    }
    setModuleStates(states as Record<ModuleKey, boolean>);
  }

  async function saveModules() {
    if (!modulesFor) return;
    setSavingModules(true);

    const { data: { user } } = await supabase.auth.getUser();

    for (const mod of ALL_MODULES) {
      const enabled = moduleStates[mod.key] || false;

      // Upsert: insert or update
      await supabase
        .from("restaurant_modules")
        .upsert(
          {
            restaurant_id: modulesFor.id,
            module_key: mod.key,
            enabled,
            enabled_at: new Date().toISOString(),
            enabled_by: user?.id || null,
          },
          { onConflict: "restaurant_id,module_key" }
        );
    }

    setSavingModules(false);
    showToast("Moduli sacuvani!", "success");
    setModulesFor(null);
  }

  function toggleAll(enabled: boolean) {
    const states: Record<string, boolean> = {};
    ALL_MODULES.forEach((m) => { states[m.key] = enabled; });
    setModuleStates(states as Record<ModuleKey, boolean>);
  }

  async function saveRestaurant() {
    if (!editing) return;
    if (!editing.name?.trim() || !editing.slug?.trim()) {
      showToast("Naziv i slug su obavezni", "warning");
      return;
    }
    setSaving(true);

    if (editing.id) {
      const { error } = await supabase.from("restaurants").update({
        name: editing.name.trim(),
        slug: editing.slug.trim(),
        address: editing.address?.trim() || "",
        phone: editing.phone?.trim() || "",
      }).eq("id", editing.id);
      if (error) { showToast(`Greska: ${error.message}`, "error"); setSaving(false); return; }
    } else {
      const res = await fetch("/api/admin/create-restaurant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editing.name.trim(),
          slug: editing.slug.trim(),
          address: editing.address?.trim() || "",
          phone: editing.phone?.trim() || "",
          owner_email: editing.owner_email?.trim() || "",
        }),
      });
      const result = await res.json();
      if (!res.ok) { showToast(result.error || "Greska", "error"); setSaving(false); return; }
    }

    showToast("Restoran sacuvan!", "success");
    setEditing(null);
    await loadData();
    setSaving(false);
  }

  async function deleteRestaurant(id: string) {
    if (!confirm("Obrisati restoran i sve podatke?")) return;
    await supabase.from("restaurants").delete().eq("id", id);
    await loadData();
  }

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted">Ucitavanje...</div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Restorani ({restaurants.length})</h1>
        <button
          onClick={() => setEditing({ name: "", slug: "", address: "", phone: "", owner_email: "" })}
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={18} /> Novi restoran
        </button>
      </div>

      <div className="space-y-3">
        {restaurants.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl border border-border bg-white p-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                <Store size={22} />
              </div>
              <div>
                <h3 className="font-semibold">{r.name}</h3>
                <p className="text-sm text-muted">/r/{r.slug} | {r.phone || "Bez telefona"}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/r/${r.slug}`} target="_blank" className="rounded-lg border border-border p-2 hover:bg-gray-50">
                <ExternalLink size={16} />
              </Link>
              <button
                onClick={() => openModules(r)}
                className="flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-medium text-orange-700 hover:bg-orange-100"
              >
                <Settings2 size={16} />
                Moduli
              </button>
              <button onClick={() => setEditing({ ...r })} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50">
                Izmeni
              </button>
              <button onClick={() => deleteRestaurant(r.id)} className="rounded-lg border border-red-200 p-2 text-red-500 hover:bg-red-50">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit restaurant modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">{editing.id ? "Izmeni restoran" : "Novi restoran"}</h3>
            <div className="space-y-3">
              <input value={editing.name || ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Naziv restorana" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
              <input value={editing.slug || ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
                placeholder="Slug (npr. moj-restoran)" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
              <input value={editing.address || ""} onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                placeholder="Adresa" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
              <input value={editing.phone || ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                placeholder="Telefon" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
              {!editing.id && (
                <input value={editing.owner_email || ""} onChange={(e) => setEditing({ ...editing, owner_email: e.target.value })}
                  placeholder="Email vlasnika (za login)" type="email"
                  className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setEditing(null)} className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50">Otkazi</button>
              <button onClick={saveRestaurant} disabled={saving}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-50">
                <Save size={16} className="mr-1 inline" /> Sacuvaj
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modules modal */}
      {modulesFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Moduli: {modulesFor.name}</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleAll(true)}
                  className="rounded-lg bg-green-100 px-3 py-1 text-xs font-medium text-green-700 hover:bg-green-200"
                >
                  Ukljuci sve
                </button>
                <button
                  onClick={() => toggleAll(false)}
                  className="rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200"
                >
                  Iskljuci sve
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {ALL_MODULES.map((mod) => (
                <label
                  key={mod.key}
                  className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 p-4 transition ${
                    moduleStates[mod.key]
                      ? "border-green-300 bg-green-50"
                      : "border-border bg-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={moduleStates[mod.key] || false}
                    onChange={(e) =>
                      setModuleStates({ ...moduleStates, [mod.key]: e.target.checked })
                    }
                    className="h-5 w-5 rounded accent-green-600"
                  />
                  <div className="flex-1">
                    <div className="font-semibold">{mod.label}</div>
                    <div className="text-sm text-muted">{mod.description}</div>
                  </div>
                  <div className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    moduleStates[mod.key]
                      ? "bg-green-200 text-green-800"
                      : "bg-gray-200 text-gray-600"
                  }`}>
                    {moduleStates[mod.key] ? "ON" : "OFF"}
                  </div>
                </label>
              ))}
            </div>

            {/* Dependency note */}
            {moduleStates.delivery_advanced && !moduleStates.delivery_basic && (
              <div className="mt-3 rounded-lg bg-yellow-50 border border-yellow-200 px-4 py-2 text-sm text-yellow-700">
                "Dostava napredna" zahteva "Dostava osnovna". Ukljucite oba.
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setModulesFor(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkazi
              </button>
              <button
                onClick={saveModules}
                disabled={savingModules}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-50"
              >
                <Save size={16} className="mr-1 inline" />
                {savingModules ? "Cuvanje..." : "Sacuvaj module"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
