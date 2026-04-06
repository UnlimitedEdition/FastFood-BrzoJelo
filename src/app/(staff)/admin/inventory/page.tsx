"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Ingredient, MenuItem, ItemIngredient } from "@/lib/types/database";
import { Plus, Trash2, Save, AlertTriangle, Link2 } from "lucide-react";

interface IngredientWithUsage extends Ingredient {
  usedBy: { menuItemId: string; menuItemName: string; quantityUsed: number }[];
}

import ModuleGate from "@/components/module-gate";

export default function InventoryPage() {
  return (
    <ModuleGate moduleKey="inventory">
      <InventoryContent />
    </ModuleGate>
  );
}

function InventoryContent() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<IngredientWithUsage[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit/Add form
  const [editing, setEditing] = useState<Partial<Ingredient> | null>(null);
  // Link ingredient to menu item
  const [linking, setLinking] = useState<{
    ingredientId: string;
    menuItemId: string;
    quantityUsed: number;
  } | null>(null);

  const supabase = createClient();

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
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

    const [{ data: ings }, { data: items }, { data: links }] = await Promise.all([
      supabase
        .from("ingredients")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .order("name"),
      supabase
        .from("menu_items")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .order("name"),
      supabase
        .from("item_ingredients")
        .select("*, menu_item:menu_items(name)")
        .order("menu_item_id"),
    ]);

    if (items) setMenuItems(items);

    if (ings) {
      const enriched: IngredientWithUsage[] = ings.map((ing) => ({
        ...ing,
        usedBy: (links ?? [])
          .filter((l: any) => l.ingredient_id === ing.id)
          .map((l: any) => ({
            menuItemId: l.menu_item_id,
            menuItemName: l.menu_item?.name ?? "—",
            quantityUsed: l.quantity_used,
          })),
      }));
      setIngredients(enriched);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveIngredient() {
    if (!editing || !restaurantId) return;
    setSaving(true);

    const payload = {
      restaurant_id: restaurantId,
      name: editing.name || "",
      unit: editing.unit || "kom",
      quantity: editing.quantity ?? 0,
      min_threshold: editing.min_threshold ?? 0,
    };

    if (editing.id) {
      await supabase.from("ingredients").update(payload).eq("id", editing.id);
    } else {
      await supabase.from("ingredients").insert(payload);
    }

    setEditing(null);
    await loadData();
    setSaving(false);
  }

  async function deleteIngredient(id: string) {
    if (!confirm("Obrisati sastojak?")) return;
    await supabase.from("item_ingredients").delete().eq("ingredient_id", id);
    await supabase.from("ingredients").delete().eq("id", id);
    await loadData();
  }

  async function saveLinking() {
    if (!linking) return;
    setSaving(true);

    await supabase.from("item_ingredients").upsert({
      menu_item_id: linking.menuItemId,
      ingredient_id: linking.ingredientId,
      quantity_used: linking.quantityUsed,
    });

    setLinking(null);
    await loadData();
    setSaving(false);
  }

  async function removeLink(menuItemId: string, ingredientId: string) {
    await supabase
      .from("item_ingredients")
      .delete()
      .eq("menu_item_id", menuItemId)
      .eq("ingredient_id", ingredientId);
    await loadData();
  }

  async function updateStock(id: string, quantity: number) {
    await supabase.from("ingredients").update({ quantity }).eq("id", id);
    await loadData();
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Upravljanje zalihama</h1>
        <button
          onClick={() =>
            setEditing({ name: "", unit: "kom", quantity: 0, min_threshold: 0 })
          }
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={18} />
          Novi sastojak
        </button>
      </div>

      {/* Low stock alerts */}
      {ingredients.some((i) => i.quantity <= i.min_threshold) && (
        <div className="mb-6 rounded-xl border-2 border-orange-300 bg-orange-50 p-4">
          <div className="mb-2 flex items-center gap-2 font-semibold text-orange-700">
            <AlertTriangle size={18} />
            Niske zalihe!
          </div>
          <div className="space-y-1">
            {ingredients
              .filter((i) => i.quantity <= i.min_threshold)
              .map((i) => (
                <div key={i.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-orange-800">
                    {i.name} — {i.quantity} {i.unit} (min: {i.min_threshold})
                  </span>
                  <button
                    onClick={() => setEditing({ ...i })}
                    className="text-orange-600 underline hover:no-underline"
                  >
                    Dopuni
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Ingredients list */}
      <div className="space-y-3">
        {ingredients.map((ing) => {
          const isLow = ing.quantity <= ing.min_threshold;
          return (
            <div
              key={ing.id}
              className={`rounded-xl border bg-white p-4 ${
                isLow ? "border-orange-300" : "border-border"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{ing.name}</h3>
                    {isLow && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
                        Niska zaliha
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-4 text-sm text-muted">
                    <span>
                      Na stanju:{" "}
                      <strong className={isLow ? "text-orange-600" : "text-green-600"}>
                        {ing.quantity} {ing.unit}
                      </strong>
                    </span>
                    <span>Min: {ing.min_threshold} {ing.unit}</span>
                  </div>

                  {/* Linked menu items */}
                  {ing.usedBy.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {ing.usedBy.map((u) => (
                        <span
                          key={u.menuItemId}
                          className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs"
                        >
                          {u.menuItemName} ({u.quantityUsed} {ing.unit})
                          <button
                            onClick={() => removeLink(u.menuItemId, ing.id)}
                            className="ml-1 text-red-400 hover:text-red-600"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setLinking({
                        ingredientId: ing.id,
                        menuItemId: menuItems[0]?.id ?? "",
                        quantityUsed: 1,
                      })
                    }
                    className="rounded-lg border border-border p-2 text-muted hover:bg-gray-50"
                    title="Poveži sa stavkom menija"
                  >
                    <Link2 size={16} />
                  </button>
                  <button
                    onClick={() => setEditing({ ...ing })}
                    className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    Izmeni
                  </button>
                  <button
                    onClick={() => deleteIngredient(ing.id)}
                    className="rounded-lg border border-red-200 p-2 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Quick stock update */}
              <form
                className="mt-3 flex items-center gap-2 border-t border-border pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const select = e.currentTarget.elements.namedItem("qty") as HTMLSelectElement;
                  const custom = e.currentTarget.elements.namedItem("customQty") as HTMLInputElement;
                  const val = select.value === "custom"
                    ? parseInt(custom.value)
                    : parseInt(select.value);
                  if (val > 0) {
                    updateStock(ing.id, ing.quantity + val);
                    select.value = "10";
                    custom.value = "";
                  }
                }}
              >
                <span className="text-sm text-muted">Dopuna:</span>
                <select
                  name="qty"
                  defaultValue="10"
                  onChange={(e) => {
                    const custom = e.currentTarget.parentElement?.querySelector<HTMLInputElement>("[name=customQty]");
                    if (custom) custom.style.display = e.target.value === "custom" ? "block" : "none";
                  }}
                  className="rounded-lg border border-border px-3 py-1 text-sm focus:border-brand focus:outline-none"
                >
                  <option value="10">+10</option>
                  <option value="25">+25</option>
                  <option value="50">+50</option>
                  <option value="100">+100</option>
                  <option value="custom">Druga količina...</option>
                </select>
                <input
                  name="customQty"
                  type="number"
                  min={1}
                  placeholder="Unesi"
                  style={{ display: "none" }}
                  className="w-20 rounded-lg border border-border px-2 py-1 text-sm focus:border-brand focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-brand px-4 py-1 text-sm font-medium text-white hover:bg-brand-dark"
                >
                  Dodaj
                </button>
              </form>
            </div>
          );
        })}

        {ingredients.length === 0 && (
          <div className="py-16 text-center">
            <div className="text-4xl mb-3">📦</div>
            <h3 className="text-lg font-semibold mb-2">Nema sastojaka</h3>
            <p className="text-muted text-sm max-w-md mx-auto mb-4">
              Dodajte sastojke koje koristite (meso, hleb, piće...).
              Zatim ih povežite sa stavkama menija da bi se zalihe
              automatski skidale kad narudžbina uđe u pripremu.
            </p>
            <button
              onClick={() =>
                setEditing({ name: "", unit: "kom", quantity: 0, min_threshold: 0 })
              }
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
            >
              <Plus size={18} />
              Dodaj prvi sastojak
            </button>
          </div>
        )}
      </div>

      {/* Edit/Add modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">
              {editing.id ? "Izmeni sastojak" : "Novi sastojak"}
            </h3>
            <div className="space-y-3">
              <input
                value={editing.name || ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Naziv (npr. Pljeskavica)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  value={editing.quantity ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, quantity: parseFloat(e.target.value) || 0 })
                  }
                  placeholder="Količina"
                  className="rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
                />
                <input
                  value={editing.unit || ""}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  placeholder="Jedinica (kom, kg, l)"
                  className="rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
                />
                <input
                  type="number"
                  value={editing.min_threshold ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      min_threshold: parseFloat(e.target.value) || 0,
                    })
                  }
                  placeholder="Min. zaliha"
                  className="rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setEditing(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkaži
              </button>
              <button
                onClick={saveIngredient}
                disabled={saving}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark"
              >
                <Save size={16} className="mr-1 inline" />
                Sačuvaj
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link ingredient to menu item modal */}
      {linking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">Poveži sa stavkom menija</h3>
            <div className="space-y-3">
              <select
                value={linking.menuItemId}
                onChange={(e) =>
                  setLinking({ ...linking, menuItemId: e.target.value })
                }
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              >
                {menuItems.map((mi) => (
                  <option key={mi.id} value={mi.id}>
                    {mi.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.1"
                value={linking.quantityUsed}
                onChange={(e) =>
                  setLinking({
                    ...linking,
                    quantityUsed: parseFloat(e.target.value) || 0,
                  })
                }
                placeholder="Količina po porudžbini"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <p className="text-sm text-muted">
                Koliko ovog sastojka troši jedna porcija izabrane stavke?
              </p>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setLinking(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkaži
              </button>
              <button
                onClick={saveLinking}
                disabled={saving}
                className="flex-1 rounded-lg bg-brand py-2 font-medium text-white hover:bg-brand-dark"
              >
                Poveži
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
