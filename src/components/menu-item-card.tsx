"use client";

import { useState } from "react";
import { Plus, Minus, ChevronDown, ChevronUp, Clock, Flame } from "lucide-react";
import type { MenuItem } from "@/lib/types/database";
import { ALLERGEN_LIST, DIETARY_TAGS, BADGE_OPTIONS } from "@/lib/types/database";
import { useCart } from "@/hooks/use-cart";

export function MenuItemCard({ item, showDetails = false }: { item: MenuItem; showDetails?: boolean }) {
  const { items, addItem, updateQuantity, updateNotes } = useCart();
  const cartItem = items.find((i) => i.menuItem.id === item.id);
  const qty = cartItem?.quantity ?? 0;
  const [open, setOpen] = useState(false);

  const hasAllergens = showDetails && item.allergens?.length > 0;
  const hasDietary = showDetails && item.dietary_tags?.length > 0;
  const hasCalories = showDetails && item.calories;
  const hasPrepTime = showDetails && item.prep_time;
  const hasSpice = showDetails && item.spice_level > 0;
  const hasBadges = item.badges?.length > 0;

  return (
    <div className="rounded-xl border border-border bg-white overflow-hidden dark:bg-[#1e1e1e] transition hover:shadow-md">
      {/* Badges row */}
      {hasBadges && (
        <div className="flex gap-1 px-3 pt-2">
          {item.badges.map((badge) => {
            const opt = BADGE_OPTIONS.find((b) => b.key === badge);
            return opt ? (
              <span key={badge} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${opt.color}`}>
                {opt.label}
              </span>
            ) : null;
          })}
        </div>
      )}

      {/* Main row */}
      <div
        className="flex gap-3 p-3 cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        {item.image_url && (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24"
          />
        )}
        <div className="flex flex-1 flex-col justify-between min-w-0">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-base sm:text-lg">{item.name}</h3>
              {open ? (
                <ChevronUp size={16} className="shrink-0 text-muted mt-0.5" />
              ) : (
                <ChevronDown size={16} className="shrink-0 text-muted mt-0.5" />
              )}
            </div>
            {!open && item.description && (
              <p className="text-sm text-muted line-clamp-2">{item.description}</p>
            )}
            {/* Quick info pills */}
            {!open && (hasPrepTime || hasSpice || hasDietary) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {hasPrepTime && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-muted dark:bg-gray-800">
                    <Clock size={10} /> {item.prep_time} min
                  </span>
                )}
                {hasSpice && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600 dark:bg-red-900/30">
                    <Flame size={10} /> {"🌶️".repeat(Math.min(item.spice_level, 3))}
                  </span>
                )}
                {hasDietary && item.dietary_tags.slice(0, 2).map((tag) => {
                  const dt = DIETARY_TAGS.find((d) => d.key === tag);
                  return dt ? (
                    <span key={tag} className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {dt.emoji} {dt.label}
                    </span>
                  ) : null;
                })}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <span className="font-bold text-brand text-lg">
                {Number(item.price).toFixed(0)} RSD
              </span>
              {hasCalories && (
                <span className="ml-2 text-xs text-muted">{item.calories} kcal</span>
              )}
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              {qty === 0 ? (
                <button
                  onClick={() => addItem(item)}
                  className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition hover:bg-brand-dark"
                >
                  <Plus size={16} />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQuantity(item.id, qty - 1)}
                    className="rounded-lg border border-border p-1.5 transition hover:bg-gray-100"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center font-semibold">{qty}</span>
                  <button
                    onClick={() => addItem(item)}
                    className="rounded-lg bg-brand p-1.5 text-white transition hover:bg-brand-dark"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded details */}
      {open && (
        <div className="border-t border-border px-3 pb-3 pt-2 bg-gray-50 dark:bg-[#161616]">
          {item.description && (
            <p className="text-sm text-muted mb-3">{item.description}</p>
          )}
          {item.image_url && (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-full h-48 sm:h-64 rounded-lg object-cover mb-3"
            />
          )}

          {/* Detailed info */}
          {showDetails && (
            <div className="space-y-2 mb-3">
              {/* Prep time + calories + spice */}
              {(hasPrepTime || hasCalories || hasSpice) && (
                <div className="flex flex-wrap gap-2">
                  {hasPrepTime && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm dark:bg-blue-900/20">
                      <Clock size={14} className="text-blue-600" />
                      <span className="text-blue-700 dark:text-blue-400">{item.prep_time} min</span>
                    </div>
                  )}
                  {hasCalories && (
                    <div className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm dark:bg-gray-800">
                      {item.calories} kcal
                    </div>
                  )}
                  {hasSpice && (
                    <div className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-sm dark:bg-red-900/20">
                      <Flame size={14} className="text-red-500" />
                      <span>{"🌶️".repeat(item.spice_level)}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Dietary tags */}
              {hasDietary && (
                <div className="flex flex-wrap gap-1.5">
                  {item.dietary_tags.map((tag) => {
                    const dt = DIETARY_TAGS.find((d) => d.key === tag);
                    return dt ? (
                      <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-400">
                        {dt.emoji} {dt.label}
                      </span>
                    ) : null;
                  })}
                </div>
              )}

              {/* Allergens */}
              {hasAllergens && (
                <div className="rounded-lg bg-yellow-50 border border-yellow-200 px-3 py-2 dark:bg-yellow-900/20 dark:border-yellow-800">
                  <p className="text-xs font-semibold text-yellow-800 dark:text-yellow-400 mb-1">Alergeni:</p>
                  <div className="flex flex-wrap gap-1">
                    {item.allergens.map((a) => {
                      const al = ALLERGEN_LIST.find((x) => x.key === a);
                      return al ? (
                        <span key={a} className="inline-flex items-center gap-0.5 rounded-full bg-yellow-100 px-2 py-0.5 text-xs text-yellow-800 dark:bg-yellow-800/40 dark:text-yellow-300">
                          {al.emoji} {al.label}
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {qty > 0 && (
            <div>
              <input
                type="text"
                value={cartItem?.notes || ""}
                onChange={(e) => updateNotes(item.id, e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="Napomena (npr. bez luka, ekstra sos...)"
                className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </div>
          )}
          {qty === 0 && (
            <button
              onClick={(e) => { e.stopPropagation(); addItem(item); }}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 font-semibold text-white hover:bg-brand-dark"
            >
              <Plus size={16} />
              Dodaj u korpu — {Number(item.price).toFixed(0)} RSD
            </button>
          )}
        </div>
      )}
    </div>
  );
}
