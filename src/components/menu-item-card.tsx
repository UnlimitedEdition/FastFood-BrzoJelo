"use client";

import { useState } from "react";
import { Plus, Minus, ChevronDown, ChevronUp } from "lucide-react";
import type { MenuItem } from "@/lib/types/database";
import { useCart } from "@/hooks/use-cart";

export function MenuItemCard({ item }: { item: MenuItem }) {
  const { items, addItem, updateQuantity, updateNotes } = useCart();
  const cartItem = items.find((i) => i.menuItem.id === item.id);
  const qty = cartItem?.quantity ?? 0;
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-white overflow-hidden dark:bg-[#1e1e1e]">
      {/* Main row — tap to expand */}
      <div
        className="flex gap-3 p-3 cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        {item.image_url && (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-20 w-20 shrink-0 rounded-lg object-cover"
          />
        )}
        <div className="flex flex-1 flex-col justify-between min-w-0">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold">{item.name}</h3>
              {open ? (
                <ChevronUp size={16} className="shrink-0 text-muted mt-0.5" />
              ) : (
                <ChevronDown size={16} className="shrink-0 text-muted mt-0.5" />
              )}
            </div>
            {!open && item.description && (
              <p className="text-sm text-muted line-clamp-1">{item.description}</p>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-bold text-brand">
              {Number(item.price).toFixed(0)} RSD
            </span>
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
            <p className="text-sm text-muted mb-2">{item.description}</p>
          )}
          {item.image_url && (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-full h-40 rounded-lg object-cover mb-2"
            />
          )}
          {qty > 0 && (
            <div className="mt-2">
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
