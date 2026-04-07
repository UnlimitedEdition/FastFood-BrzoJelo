"use client";

import { useState, useEffect } from "react";
import { Plus, Minus, ChevronDown, ChevronUp, Clock, Flame } from "lucide-react";
import type { MenuItem, MenuItemVariant, MenuItemAddon } from "@/lib/types/database";
import { ALLERGEN_LIST, DIETARY_TAGS, BADGE_OPTIONS } from "@/lib/types/database";
import { useCart, getItemKey, getItemPrice, type AddItemOptions } from "@/hooks/use-cart";
import { createClient } from "@/lib/supabase/client";

interface MenuItemCardProps {
  item: MenuItem;
  showDetails?: boolean;
  showVariants?: boolean;
  showAddons?: boolean;
}

export function MenuItemCard({ item, showDetails = false, showVariants = false, showAddons = false }: MenuItemCardProps) {
  const { items, addItem, updateQuantity, updateNotes } = useCart();
  const [open, setOpen] = useState(false);

  // Variants & Addons state
  const [variants, setVariants] = useState<MenuItemVariant[]>([]);
  const [addons, setAddons] = useState<MenuItemAddon[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<MenuItemVariant | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<Set<string>>(new Set());

  // Find all cart items for this menu item (could be multiple with different variants)
  const cartItemsForThis = items.filter((i) => i.menuItem.id === item.id);
  const totalQty = cartItemsForThis.reduce((s, i) => s + i.quantity, 0);

  // Simple key for items without variants
  const simpleKey = `${item.id}||`;

  // Load variants & addons when expanded
  useEffect(() => {
    if (!open) return;
    if (!showVariants && !showAddons) return;
    if (variants.length > 0 || addons.length > 0) return;

    setLoadingExtras(true);
    const supabase = createClient();

    async function load() {
      if (showVariants) {
        const { data: varData } = await supabase.from("menu_item_variants").select("*").eq("menu_item_id", item.id).order("sort_order");
        if (varData) setVariants(varData as MenuItemVariant[]);
      }

      if (showAddons) {
        const { data: links } = await supabase.from("menu_item_addon_links").select("addon_id").eq("menu_item_id", item.id);
        if (links && links.length > 0) {
          const ids = links.map((l) => l.addon_id);
          const { data: addonData } = await supabase.from("menu_item_addons").select("*").in("id", ids).eq("available", true).order("sort_order");
          if (addonData) setAddons(addonData as MenuItemAddon[]);
        }
      }
      setLoadingExtras(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, showVariants, showAddons, item.id]);

  function toggleAddon(id: string) {
    setSelectedAddonIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function calculateTotal(): number {
    const base = selectedVariant ? Number(selectedVariant.price) : Number(item.price);
    const addonsTotal = addons.filter((a) => selectedAddonIds.has(a.id)).reduce((s, a) => s + Number(a.price), 0);
    return base + addonsTotal;
  }

  function handleAddToCart() {
    const opts: AddItemOptions = {};
    if (selectedVariant) {
      opts.variantId = selectedVariant.id;
      opts.variantName = selectedVariant.name;
      opts.variantPrice = Number(selectedVariant.price);
    }
    if (selectedAddonIds.size > 0) {
      const selected = addons.filter((a) => selectedAddonIds.has(a.id));
      opts.addonIds = selected.map((a) => a.id);
      opts.addonNames = selected.map((a) => a.name);
      opts.addonsPrice = selected.reduce((s, a) => s + Number(a.price), 0);
    }
    addItem(item, opts);
  }

  // Quick +/- for items without variants (simple mode)
  const hasVariantsOrAddons = variants.length > 0 || addons.length > 0;
  const simpleCartItem = !hasVariantsOrAddons ? cartItemsForThis[0] : null;
  const simpleQty = simpleCartItem?.quantity ?? 0;

  const allergens = item.allergens ?? [];
  const dietaryTags = item.dietary_tags ?? [];
  const badges = item.badges ?? [];
  const spiceLevel = item.spice_level ?? 0;

  const hasAllergens = showDetails && allergens.length > 0;
  const hasDietary = showDetails && dietaryTags.length > 0;
  const hasCalories = showDetails && item.calories;
  const hasPrepTime = showDetails && item.prep_time;
  const hasSpice = showDetails && spiceLevel > 0;
  const hasBadges = badges.length > 0;

  return (
    <div className="rounded-xl border border-border bg-white overflow-hidden shadow-sm dark:bg-[#1e1e1e] dark:border-gray-700 transition hover:shadow-lg">
      {/* Badges */}
      {hasBadges && (
        <div className="flex gap-1 px-3 pt-2">
          {badges.map((badge) => {
            const opt = BADGE_OPTIONS.find((b) => b.key === badge);
            return opt ? (
              <span key={badge} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${opt.color}`}>{opt.label}</span>
            ) : null;
          })}
        </div>
      )}

      {/* Main row */}
      <div className="flex gap-3 p-3 cursor-pointer" onClick={() => setOpen(!open)}>
        {item.image_url && (
          <img src={item.image_url} alt={item.name} className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24" />
        )}
        <div className="flex flex-1 flex-col justify-between min-w-0">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white">{item.name}</h3>
              {open ? <ChevronUp size={16} className="shrink-0 text-muted mt-0.5" /> : <ChevronDown size={16} className="shrink-0 text-muted mt-0.5" />}
            </div>
            {!open && item.description && (
              <p className="text-sm text-muted line-clamp-2">{item.description}</p>
            )}
            {!open && (hasPrepTime || hasSpice || hasDietary) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {hasPrepTime && <span className="inline-flex items-center gap-0.5 rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs text-muted"><Clock size={10} /> {item.prep_time} min</span>}
                {hasSpice && <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 dark:bg-red-900/30 px-2 py-0.5 text-xs text-red-600"><Flame size={10} /> {"🌶️".repeat(Math.min(spiceLevel, 3))}</span>}
                {hasDietary && dietaryTags.slice(0, 2).map((tag) => { const dt = DIETARY_TAGS.find((d) => d.key === tag); return dt ? <span key={tag} className="rounded-full bg-green-50 dark:bg-green-900/30 px-2 py-0.5 text-xs text-green-700 dark:text-green-400">{dt.emoji} {dt.label}</span> : null; })}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <span className="font-bold text-brand text-lg">{Number(item.price).toFixed(0)} RSD</span>
              {hasCalories && <span className="ml-2 text-xs text-muted">{item.calories} kcal</span>}
            </div>
            {/* Quick +/- only for simple items (no variants) */}
            {!hasVariantsOrAddons && (
              <div onClick={(e) => e.stopPropagation()}>
                {simpleQty === 0 ? (
                  <button onClick={() => addItem(item)} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark"><Plus size={16} /></button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQuantity(simpleKey, simpleQty - 1)} className="rounded-lg border border-border dark:border-gray-600 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"><Minus size={14} /></button>
                    <span className="w-6 text-center font-semibold text-gray-900 dark:text-white">{simpleQty}</span>
                    <button onClick={() => addItem(item)} className="rounded-lg bg-brand p-1.5 text-white hover:bg-brand-dark"><Plus size={14} /></button>
                  </div>
                )}
              </div>
            )}
            {/* Badge showing total qty when has variants */}
            {hasVariantsOrAddons && totalQty > 0 && (
              <span className="rounded-full bg-brand px-2.5 py-0.5 text-sm font-bold text-white">{totalQty}</span>
            )}
          </div>
        </div>
      </div>

      {/* Expanded */}
      {open && (
        <div className="border-t border-border dark:border-gray-700 px-3 pb-3 pt-2 bg-gray-50 dark:bg-[#161616]">
          {item.description && <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{item.description}</p>}
          {item.image_url && <img src={item.image_url} alt={item.name} className="w-full h-48 sm:h-64 rounded-lg object-cover mb-3" />}

          {/* Details (allergens, dietary, etc.) */}
          {showDetails && (
            <div className="space-y-2 mb-3">
              {(hasPrepTime || hasCalories || hasSpice) && (
                <div className="flex flex-wrap gap-2">
                  {hasPrepTime && <div className="flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 px-3 py-1.5 text-sm"><Clock size={14} className="text-blue-600" /><span className="text-blue-700 dark:text-blue-400">{item.prep_time} min</span></div>}
                  {hasCalories && <div className="rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-1.5 text-sm">{item.calories} kcal</div>}
                  {hasSpice && <div className="flex items-center gap-1 rounded-lg bg-red-50 dark:bg-red-900/20 px-3 py-1.5 text-sm"><Flame size={14} className="text-red-500" /><span>{"🌶️".repeat(spiceLevel)}</span></div>}
                </div>
              )}
              {hasDietary && (
                <div className="flex flex-wrap gap-1.5">
                  {dietaryTags.map((tag) => { const dt = DIETARY_TAGS.find((d) => d.key === tag); return dt ? <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-green-100 dark:bg-green-900/30 px-2.5 py-1 text-xs font-medium text-green-800 dark:text-green-400">{dt.emoji} {dt.label}</span> : null; })}
                </div>
              )}
              {hasAllergens && (
                <div className="rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 px-3 py-2">
                  <p className="text-xs font-semibold text-yellow-800 dark:text-yellow-400 mb-1">Alergeni:</p>
                  <div className="flex flex-wrap gap-1">
                    {allergens.map((a) => { const al = ALLERGEN_LIST.find((x) => x.key === a); return al ? <span key={a} className="inline-flex items-center gap-0.5 rounded-full bg-yellow-100 dark:bg-yellow-800/40 px-2 py-0.5 text-xs text-yellow-800 dark:text-yellow-300">{al.emoji} {al.label}</span> : null; })}
                  </div>
                </div>
              )}
            </div>
          )}

          {loadingExtras && <div className="py-2 text-sm text-muted text-center">Učitavanje opcija...</div>}

          {/* Variant selection */}
          {variants.length > 0 && (
            <div className="mb-3">
              <p className="text-sm font-semibold mb-2 text-gray-900 dark:text-white">Izaberite veličinu:</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setSelectedVariant(v); }}
                    className={`rounded-lg border-2 px-3 py-2 text-sm font-medium transition ${
                      selectedVariant?.id === v.id
                        ? "border-brand bg-brand/10 text-brand"
                        : "border-border dark:border-gray-600 hover:border-gray-300"
                    }`}
                  >
                    <div className="text-gray-900 dark:text-white">{v.name}</div>
                    <div className="font-bold text-gray-900 dark:text-white">{Number(v.price).toFixed(0)} RSD</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Addon selection */}
          {addons.length > 0 && (
            <div className="mb-3">
              <p className="text-sm font-semibold mb-2 text-gray-900 dark:text-white">Dodaci:</p>
              <div className="space-y-1.5">
                {addons.map((a) => (
                  <label
                    key={a.id}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer transition ${
                      selectedAddonIds.has(a.id)
                        ? "border-brand bg-brand/5"
                        : "border-border dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedAddonIds.has(a.id)}
                        onChange={() => toggleAddon(a.id)}
                        className="h-4 w-4 rounded accent-brand"
                      />
                      <span className="text-sm text-gray-900 dark:text-white">{a.name}</span>
                    </div>
                    <span className="text-sm font-semibold text-brand">+{Number(a.price).toFixed(0)} RSD</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Notes for existing cart items */}
          {simpleCartItem && simpleQty > 0 && !hasVariantsOrAddons && (
            <div className="mb-2">
              <input
                type="text"
                value={simpleCartItem.notes || ""}
                onChange={(e) => updateNotes(simpleKey, e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="Napomena (npr. bez luka, ekstra sos...)"
                className="w-full rounded-lg border border-border dark:border-gray-600 dark:bg-gray-800 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </div>
          )}

          {/* Add to cart button */}
          <button
            onClick={(e) => { e.stopPropagation(); handleAddToCart(); }}
            disabled={variants.length > 0 && !selectedVariant}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            <Plus size={16} />
            Dodaj u korpu — {calculateTotal().toFixed(0)} RSD
          </button>

          {variants.length > 0 && !selectedVariant && (
            <p className="mt-1 text-xs text-red-500 text-center">Izaberite veličinu pre dodavanja</p>
          )}
        </div>
      )}
    </div>
  );
}
