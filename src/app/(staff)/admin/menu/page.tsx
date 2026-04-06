"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Category, MenuItem } from "@/lib/types/database";
import { Plus, Trash2, GripVertical, Save } from "lucide-react";

interface CategoryWithItems extends Category {
  menu_items: MenuItem[];
}

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<CategoryWithItems[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // New item form state
  const [newCatName, setNewCatName] = useState("");
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> & { category_id: string } | null>(null);

  const supabase = createClient();

  async function load() {
    // For now, get the first restaurant owned by current user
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

    const { data: cats } = await supabase
      .from("categories")
      .select("*, menu_items(*)")
      .eq("restaurant_id", restaurant.id)
      .order("sort_order");

    if (cats) setCategories(cats as CategoryWithItems[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addCategory() {
    if (!newCatName.trim() || !restaurantId) return;
    setSaving(true);
    await supabase.from("categories").insert({
      restaurant_id: restaurantId,
      name: newCatName.trim(),
      sort_order: categories.length,
    });
    setNewCatName("");
    await load();
    setSaving(false);
  }

  async function deleteCategory(id: string) {
    if (!confirm("Obrisati kategoriju i sve stavke?")) return;
    await supabase.from("menu_items").delete().eq("category_id", id);
    await supabase.from("categories").delete().eq("id", id);
    await load();
  }

  async function saveItem() {
    if (!editingItem || !restaurantId) return;
    setSaving(true);

    const payload = {
      category_id: editingItem.category_id,
      restaurant_id: restaurantId,
      name: editingItem.name || "",
      description: editingItem.description || null,
      price: editingItem.price || 0,
      image_url: editingItem.image_url || null,
      available: editingItem.available ?? true,
      sort_order: editingItem.sort_order || 0,
    };

    if (editingItem.id) {
      await supabase.from("menu_items").update(payload).eq("id", editingItem.id);
    } else {
      await supabase.from("menu_items").insert(payload);
    }

    setEditingItem(null);
    await load();
    setSaving(false);
  }

  async function deleteItem(id: string) {
    if (!confirm("Obrisati stavku?")) return;
    await supabase.from("menu_items").delete().eq("id", id);
    await load();
  }

  async function toggleAvailable(item: MenuItem) {
    await supabase
      .from("menu_items")
      .update({ available: !item.available })
      .eq("id", item.id);
    await load();
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg text-muted">Učitavanje...</div>
      </div>
    );
  }

  if (!restaurantId) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <p className="text-muted">Nemate registrovan restoran. Kontaktirajte podršku.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Upravljanje menijem</h1>

      {/* Add category */}
      <div className="mb-8 flex gap-2">
        <input
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          placeholder="Nova kategorija (npr. Burgeri)"
          className="flex-1 rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
          onKeyDown={(e) => e.key === "Enter" && addCategory()}
        />
        <button
          onClick={addCategory}
          disabled={saving}
          className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Categories and items */}
      {categories.map((cat) => (
        <div key={cat.id} className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GripVertical size={16} className="text-muted cursor-grab" />
              <h2 className="text-lg font-semibold">{cat.name}</h2>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  setEditingItem({
                    category_id: cat.id,
                    name: "",
                    price: 0,
                    available: true,
                    sort_order: cat.menu_items.length,
                  })
                }
                className="rounded-lg border border-border px-3 py-1 text-sm hover:bg-gray-50"
              >
                + Stavka
              </button>
              <button
                onClick={() => deleteCategory(cat.id)}
                className="rounded-lg border border-red-200 p-1 text-red-500 hover:bg-red-50"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {cat.menu_items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between rounded-lg border border-border bg-white p-3 ${
                  !item.available ? "opacity-50" : ""
                }`}
              >
                <div className="flex-1">
                  <span className="font-medium">{item.name}</span>
                  <span className="ml-2 text-brand font-semibold">
                    {item.price.toFixed(0)} RSD
                  </span>
                  {item.description && (
                    <p className="text-sm text-muted">{item.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleAvailable(item)}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      item.available
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {item.available ? "Dostupno" : "Nedostupno"}
                  </button>
                  <button
                    onClick={() => setEditingItem({ ...item })}
                    className="rounded-lg border border-border px-2 py-1 text-sm hover:bg-gray-50"
                  >
                    Izmeni
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Edit/Add item modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="mb-4 text-lg font-bold">
              {editingItem.id ? "Izmeni stavku" : "Nova stavka"}
            </h3>
            <div className="space-y-3">
              <input
                value={editingItem.name || ""}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, name: e.target.value })
                }
                placeholder="Naziv (npr. Čizburger)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <textarea
                value={editingItem.description || ""}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, description: e.target.value })
                }
                placeholder="Opis (opciono)"
                rows={2}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <input
                type="number"
                value={editingItem.price || ""}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    price: parseFloat(e.target.value) || 0,
                  })
                }
                placeholder="Cena (RSD)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <input
                value={editingItem.image_url || ""}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, image_url: e.target.value })
                }
                placeholder="URL slike (opciono)"
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setEditingItem(null)}
                className="flex-1 rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Otkaži
              </button>
              <button
                onClick={saveItem}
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
    </div>
  );
}
