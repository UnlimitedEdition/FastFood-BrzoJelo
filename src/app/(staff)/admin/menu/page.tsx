"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Category, MenuItem, MenuItemVariant, MenuItemAddon, ModuleKey } from "@/lib/types/database";
import { ALLERGEN_LIST, DIETARY_TAGS, BADGE_OPTIONS } from "@/lib/types/database";
import { Plus, Trash2, GripVertical, Save, X, Clock, Flame } from "lucide-react";

interface CategoryWithItems extends Category {
  menu_items: MenuItem[];
}

type EditTab = "basic" | "details" | "variants" | "addons";

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<CategoryWithItems[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> & { category_id: string } | null>(null);
  const [editTab, setEditTab] = useState<EditTab>("basic");

  // Module states
  const [hasDetails, setHasDetails] = useState(false);
  const [hasVariants, setHasVariants] = useState(false);
  const [hasAddons, setHasAddons] = useState(false);

  // Variants for current editing item
  const [itemVariants, setItemVariants] = useState<MenuItemVariant[]>([]);
  const [newVariantName, setNewVariantName] = useState("");
  const [newVariantPrice, setNewVariantPrice] = useState("");

  // Restaurant addons + links for current item
  const [allAddons, setAllAddons] = useState<MenuItemAddon[]>([]);
  const [linkedAddonIds, setLinkedAddonIds] = useState<Set<string>>(new Set());
  const [newAddonName, setNewAddonName] = useState("");
  const [newAddonPrice, setNewAddonPrice] = useState("");

  const supabase = createClient();

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: restaurant } = await supabase
      .from("restaurants").select("id").eq("owner_id", user.id).single();
    if (!restaurant) { setLoading(false); return; }
    setRestaurantId(restaurant.id);

    // Load modules
    const { data: mods } = await supabase
      .from("restaurant_modules").select("module_key")
      .eq("restaurant_id", restaurant.id).eq("enabled", true)
      .in("module_key", ["menu_details", "menu_variants", "menu_addons"]);
    if (mods) {
      const keys = mods.map((m) => m.module_key);
      setHasDetails(keys.includes("menu_details"));
      setHasVariants(keys.includes("menu_variants"));
      setHasAddons(keys.includes("menu_addons"));
    }

    // Load categories with items
    const { data: cats } = await supabase
      .from("categories").select("*, menu_items(*)").eq("restaurant_id", restaurant.id).order("sort_order");
    if (cats) setCategories(cats as CategoryWithItems[]);

    // Load all addons for restaurant
    const { data: addonsData } = await supabase
      .from("menu_item_addons").select("*").eq("restaurant_id", restaurant.id).order("sort_order");
    if (addonsData) setAllAddons(addonsData as MenuItemAddon[]);

    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  async function addCategory() {
    if (!newCatName.trim() || !restaurantId) return;
    setSaving(true);
    await supabase.from("categories").insert({ restaurant_id: restaurantId, name: newCatName.trim(), sort_order: categories.length });
    setNewCatName("");
    await loadData();
    setSaving(false);
  }

  async function deleteCategory(id: string) {
    if (!confirm("Obrisati kategoriju i sve stavke?")) return;
    await supabase.from("menu_items").delete().eq("category_id", id);
    await supabase.from("categories").delete().eq("id", id);
    await loadData();
  }

  async function openEditor(item: Partial<MenuItem> & { category_id: string }) {
    setEditingItem(item);
    setEditTab("basic");
    setItemVariants([]);
    setLinkedAddonIds(new Set());

    if (item.id) {
      // Load variants
      const { data: vars } = await supabase
        .from("menu_item_variants").select("*").eq("menu_item_id", item.id).order("sort_order");
      if (vars) setItemVariants(vars as MenuItemVariant[]);

      // Load addon links
      const { data: links } = await supabase
        .from("menu_item_addon_links").select("addon_id").eq("menu_item_id", item.id);
      if (links) setLinkedAddonIds(new Set(links.map((l) => l.addon_id)));
    }
  }

  async function saveItem() {
    if (!editingItem || !restaurantId) return;
    setSaving(true);

    const payload: Record<string, unknown> = {
      category_id: editingItem.category_id,
      restaurant_id: restaurantId,
      name: editingItem.name || "",
      description: editingItem.description || null,
      price: editingItem.price || 0,
      image_url: editingItem.image_url || null,
      available: editingItem.available ?? true,
      sort_order: editingItem.sort_order || 0,
    };

    // Details fields
    if (hasDetails) {
      payload.allergens = editingItem.allergens || [];
      payload.dietary_tags = editingItem.dietary_tags || [];
      payload.calories = editingItem.calories || null;
      payload.prep_time = editingItem.prep_time || null;
      payload.spice_level = editingItem.spice_level || 0;
      payload.badges = editingItem.badges || [];
    }

    let itemId = editingItem.id;

    if (itemId) {
      await supabase.from("menu_items").update(payload).eq("id", itemId);
    } else {
      const { data } = await supabase.from("menu_items").insert(payload).select("id").single();
      if (data) itemId = data.id;
    }

    // Save addon links
    if (itemId && hasAddons) {
      await supabase.from("menu_item_addon_links").delete().eq("menu_item_id", itemId);
      if (linkedAddonIds.size > 0) {
        await supabase.from("menu_item_addon_links").insert(
          Array.from(linkedAddonIds).map((addonId) => ({ menu_item_id: itemId!, addon_id: addonId }))
        );
      }
    }

    setEditingItem(null);
    await loadData();
    setSaving(false);
  }

  async function deleteItem(id: string) {
    if (!confirm("Obrisati stavku?")) return;
    await supabase.from("menu_items").delete().eq("id", id);
    await loadData();
  }

  async function toggleAvailable(item: MenuItem) {
    await supabase.from("menu_items").update({ available: !item.available }).eq("id", item.id);
    await loadData();
  }

  // Variant CRUD
  async function addVariant() {
    if (!editingItem?.id || !newVariantName.trim() || !newVariantPrice) return;
    await supabase.from("menu_item_variants").insert({
      menu_item_id: editingItem.id, name: newVariantName.trim(),
      price: parseFloat(newVariantPrice), sort_order: itemVariants.length,
    });
    const { data } = await supabase.from("menu_item_variants").select("*").eq("menu_item_id", editingItem.id).order("sort_order");
    if (data) setItemVariants(data as MenuItemVariant[]);
    setNewVariantName(""); setNewVariantPrice("");
  }

  async function deleteVariant(id: string) {
    await supabase.from("menu_item_variants").delete().eq("id", id);
    setItemVariants(itemVariants.filter((v) => v.id !== id));
  }

  // Addon CRUD (restaurant-wide)
  async function addAddon() {
    if (!restaurantId || !newAddonName.trim() || !newAddonPrice) return;
    await supabase.from("menu_item_addons").insert({
      restaurant_id: restaurantId, name: newAddonName.trim(),
      price: parseFloat(newAddonPrice), sort_order: allAddons.length,
    });
    const { data } = await supabase.from("menu_item_addons").select("*").eq("restaurant_id", restaurantId).order("sort_order");
    if (data) setAllAddons(data as MenuItemAddon[]);
    setNewAddonName(""); setNewAddonPrice("");
  }

  async function deleteAddon(id: string) {
    if (!confirm("Obrisati dodatak?")) return;
    await supabase.from("menu_item_addon_links").delete().eq("addon_id", id);
    await supabase.from("menu_item_addons").delete().eq("id", id);
    setAllAddons(allAddons.filter((a) => a.id !== id));
    linkedAddonIds.delete(id);
    setLinkedAddonIds(new Set(linkedAddonIds));
  }

  function toggleAllergen(key: string) {
    if (!editingItem) return;
    const current = editingItem.allergens || [];
    const updated = current.includes(key) ? current.filter((a) => a !== key) : [...current, key];
    setEditingItem({ ...editingItem, allergens: updated });
  }

  function toggleDietary(key: string) {
    if (!editingItem) return;
    const current = editingItem.dietary_tags || [];
    const updated = current.includes(key) ? current.filter((d) => d !== key) : [...current, key];
    setEditingItem({ ...editingItem, dietary_tags: updated });
  }

  function toggleBadge(key: string) {
    if (!editingItem) return;
    const current = editingItem.badges || [];
    const updated = current.includes(key) ? current.filter((b) => b !== key) : [...current, key];
    setEditingItem({ ...editingItem, badges: updated });
  }

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center text-muted">Učitavanje...</div>;
  if (!restaurantId) return <div className="flex min-h-[60vh] items-center justify-center text-muted">Nemate restoran.</div>;

  const tabs: { id: EditTab; label: string; show: boolean }[] = [
    { id: "basic", label: "Osnovno", show: true },
    { id: "details", label: "Detalji", show: hasDetails },
    { id: "variants", label: "Veličine", show: hasVariants },
    { id: "addons", label: "Dodaci", show: hasAddons },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Upravljanje menijem</h1>

      {/* Add category */}
      <div className="mb-8 flex gap-2">
        <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)}
          placeholder="Nova kategorija (npr. Burgeri)"
          className="flex-1 rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
          onKeyDown={(e) => e.key === "Enter" && addCategory()} />
        <button onClick={addCategory} disabled={saving} className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark">
          <Plus size={20} />
        </button>
      </div>

      {/* Categories */}
      {categories.map((cat) => (
        <div key={cat.id} className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GripVertical size={16} className="text-muted" />
              <h2 className="text-lg font-semibold">{cat.name}</h2>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEditor({ category_id: cat.id, name: "", price: 0, available: true, sort_order: cat.menu_items.length, allergens: [], dietary_tags: [], badges: [], spice_level: 0 })}
                className="rounded-lg border border-border px-3 py-1 text-sm hover:bg-gray-50">+ Stavka</button>
              <button onClick={() => deleteCategory(cat.id)} className="rounded-lg border border-red-200 p-1 text-red-500 hover:bg-red-50">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {(cat.menu_items as MenuItem[]).map((item) => (
              <div key={item.id} className={`flex items-center justify-between rounded-lg border border-border bg-white p-3 ${!item.available ? "opacity-50" : ""}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-brand font-semibold">{Number(item.price).toFixed(0)} RSD</span>
                    {item.badges?.map((b) => { const opt = BADGE_OPTIONS.find((x) => x.key === b); return opt ? <span key={b} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${opt.color}`}>{opt.label}</span> : null; })}
                  </div>
                  {item.description && <p className="text-sm text-muted truncate">{item.description}</p>}
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.prep_time && <span className="text-xs text-muted"><Clock size={10} className="inline" /> {item.prep_time}min</span>}
                    {item.spice_level > 0 && <span className="text-xs"><Flame size={10} className="inline text-red-500" /> {"🌶️".repeat(item.spice_level)}</span>}
                    {item.dietary_tags?.map((t) => { const dt = DIETARY_TAGS.find((d) => d.key === t); return dt ? <span key={t} className="text-xs text-green-600">{dt.emoji}</span> : null; })}
                    {item.allergens?.length > 0 && <span className="text-xs text-yellow-600">⚠️ {item.allergens.length} alergena</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <button onClick={() => toggleAvailable(item)} className={`rounded-full px-3 py-1 text-xs font-medium ${item.available ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                    {item.available ? "Dostupno" : "Nedostupno"}
                  </button>
                  <button onClick={() => openEditor({ ...item })} className="rounded-lg border border-border px-2 py-1 text-sm hover:bg-gray-50">Izmeni</button>
                  <button onClick={() => deleteItem(item.id)} className="text-red-400 hover:text-red-600"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Edit modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-auto rounded-2xl bg-white">
            {/* Modal header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-white px-6 py-4">
              <h3 className="text-lg font-bold">{editingItem.id ? "Izmeni stavku" : "Nova stavka"}</h3>
              <button onClick={() => setEditingItem(null)} className="rounded-lg p-1 hover:bg-gray-100"><X size={20} /></button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-border bg-gray-50 px-6">
              {tabs.filter((t) => t.show).map((tab) => (
                <button key={tab.id} onClick={() => setEditTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${editTab === tab.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-gray-700"}`}>
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="px-6 py-5">
              {/* Tab: Basic */}
              {editTab === "basic" && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Naziv *</label>
                    <input value={editingItem.name || ""} onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                      placeholder="Npr. Čizburger" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Opis</label>
                    <textarea value={editingItem.description || ""} onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                      placeholder="Kratak opis stavke..." rows={2} className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Cena (RSD) *</label>
                    <input type="number" value={editingItem.price || ""} onChange={(e) => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                      placeholder="299" className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">URL slike</label>
                    <input value={editingItem.image_url || ""} onChange={(e) => setEditingItem({ ...editingItem, image_url: e.target.value })}
                      placeholder="https://..." className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none" />
                    {editingItem.image_url && <img src={editingItem.image_url} alt="" className="mt-2 h-24 rounded-lg object-cover" />}
                  </div>
                </div>
              )}

              {/* Tab: Details */}
              {editTab === "details" && hasDetails && (
                <div className="space-y-4">
                  {/* Allergens */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold">Alergeni</label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {ALLERGEN_LIST.map((a) => (
                        <label key={a.key} className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer text-sm transition ${
                          editingItem.allergens?.includes(a.key) ? "border-yellow-400 bg-yellow-50" : "border-border hover:bg-gray-50"}`}>
                          <input type="checkbox" checked={editingItem.allergens?.includes(a.key) || false} onChange={() => toggleAllergen(a.key)} className="accent-yellow-500" />
                          <span>{a.emoji} {a.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Dietary */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold">Dijeta oznake</label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DIETARY_TAGS.map((d) => (
                        <label key={d.key} className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer text-sm transition ${
                          editingItem.dietary_tags?.includes(d.key) ? "border-green-400 bg-green-50" : "border-border hover:bg-gray-50"}`}>
                          <input type="checkbox" checked={editingItem.dietary_tags?.includes(d.key) || false} onChange={() => toggleDietary(d.key)} className="accent-green-500" />
                          <span>{d.emoji} {d.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Badges */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold">Bedževi</label>
                    <div className="flex flex-wrap gap-2">
                      {BADGE_OPTIONS.map((b) => (
                        <button key={b.key} type="button" onClick={() => toggleBadge(b.key)}
                          className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                            editingItem.badges?.includes(b.key) ? `${b.color} ring-2 ring-brand` : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}>
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Calories, Prep time, Spice */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium">Kalorije</label>
                      <input type="number" value={editingItem.calories || ""} onChange={(e) => setEditingItem({ ...editingItem, calories: parseInt(e.target.value) || null })}
                        placeholder="450" className="w-full rounded-lg border border-border px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Vreme (min)</label>
                      <input type="number" value={editingItem.prep_time || ""} onChange={(e) => setEditingItem({ ...editingItem, prep_time: parseInt(e.target.value) || null })}
                        placeholder="10" className="w-full rounded-lg border border-border px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Začinjenost</label>
                      <select value={editingItem.spice_level || 0} onChange={(e) => setEditingItem({ ...editingItem, spice_level: parseInt(e.target.value) })}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm">
                        <option value={0}>Bez</option>
                        <option value={1}>🌶️ Blago</option>
                        <option value={2}>🌶️🌶️ Srednje</option>
                        <option value={3}>🌶️🌶️🌶️ Ljuto</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: Variants */}
              {editTab === "variants" && hasVariants && (
                <div className="space-y-3">
                  {!editingItem.id && (
                    <div className="rounded-lg bg-yellow-50 border border-yellow-200 px-4 py-2 text-sm text-yellow-700">
                      Sačuvajte stavku prvo, pa dodajte veličine.
                    </div>
                  )}
                  {editingItem.id && (
                    <>
                      <p className="text-sm text-muted">Dodajte veličine sa različitim cenama. Ako stavka ima veličine, mušterija mora izabrati jednu.</p>
                      {itemVariants.map((v) => (
                        <div key={v.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                          <div className="flex-1">
                            <span className="font-medium">{v.name}</span>
                            <span className="ml-2 text-brand font-semibold">{Number(v.price).toFixed(0)} RSD</span>
                          </div>
                          <button onClick={() => deleteVariant(v.id)} className="text-red-400 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input value={newVariantName} onChange={(e) => setNewVariantName(e.target.value)}
                          placeholder="Naziv (npr. Velika)" className="flex-1 rounded-lg border border-border px-3 py-2 text-sm" />
                        <input type="number" value={newVariantPrice} onChange={(e) => setNewVariantPrice(e.target.value)}
                          placeholder="Cena" className="w-24 rounded-lg border border-border px-3 py-2 text-sm" />
                        <button onClick={addVariant} className="rounded-lg bg-brand px-3 py-2 text-sm text-white hover:bg-brand-dark"><Plus size={16} /></button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Tab: Addons */}
              {editTab === "addons" && hasAddons && (
                <div className="space-y-4">
                  {!editingItem.id && (
                    <div className="rounded-lg bg-yellow-50 border border-yellow-200 px-4 py-2 text-sm text-yellow-700">
                      Sačuvajte stavku prvo, pa dodelite dodatke.
                    </div>
                  )}
                  {editingItem.id && (
                    <>
                      {/* Assign existing addons */}
                      <div>
                        <p className="text-sm font-semibold mb-2">Koji dodaci važe za ovu stavku?</p>
                        {allAddons.length === 0 && <p className="text-sm text-muted">Nema dodataka. Kreirajte ispod.</p>}
                        <div className="space-y-1.5">
                          {allAddons.map((a) => (
                            <label key={a.id} className={`flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer transition ${
                              linkedAddonIds.has(a.id) ? "border-brand bg-brand/5" : "border-border hover:bg-gray-50"}`}>
                              <div className="flex items-center gap-2">
                                <input type="checkbox" checked={linkedAddonIds.has(a.id)}
                                  onChange={() => { const next = new Set(linkedAddonIds); if (next.has(a.id)) next.delete(a.id); else next.add(a.id); setLinkedAddonIds(next); }}
                                  className="accent-brand" />
                                <span className="text-sm">{a.name}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-brand">+{Number(a.price).toFixed(0)} RSD</span>
                                <button onClick={() => deleteAddon(a.id)} className="text-red-400 hover:text-red-600"><Trash2 size={14} /></button>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Create new addon */}
                      <div className="border-t border-border pt-3">
                        <p className="text-sm font-semibold mb-2">Novi dodatak (za ceo restoran)</p>
                        <div className="flex gap-2">
                          <input value={newAddonName} onChange={(e) => setNewAddonName(e.target.value)}
                            placeholder="Naziv (npr. Ekstra sir)" className="flex-1 rounded-lg border border-border px-3 py-2 text-sm" />
                          <input type="number" value={newAddonPrice} onChange={(e) => setNewAddonPrice(e.target.value)}
                            placeholder="Cena" className="w-24 rounded-lg border border-border px-3 py-2 text-sm" />
                          <button onClick={addAddon} className="rounded-lg bg-brand px-3 py-2 text-sm text-white hover:bg-brand-dark"><Plus size={16} /></button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="sticky bottom-0 flex gap-2 border-t border-border bg-white px-6 py-4">
              <button onClick={() => setEditingItem(null)} className="flex-1 rounded-lg border border-border py-2.5 font-medium hover:bg-gray-50">Otkaži</button>
              <button onClick={saveItem} disabled={saving} className="flex-1 rounded-lg bg-brand py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-50">
                <Save size={16} className="mr-1 inline" /> {saving ? "Čuvanje..." : "Sačuvaj"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
