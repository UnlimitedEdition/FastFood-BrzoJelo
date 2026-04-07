"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingCart, X, Plus, Minus, Trash2 } from "lucide-react";
import { useCart, getItemKey, getItemPrice } from "@/hooks/use-cart";

export function CartBar({
  slug,
  tableNumber,
  tableToken,
}: {
  slug: string;
  tableNumber: string | null;
  tableToken: string | null;
}) {
  const { items, total, itemCount, updateQuantity, removeItem } = useCart();
  const [open, setOpen] = useState(false);

  if (items.length === 0) return null;

  const count = itemCount();
  const totalPrice = total();

  const params = new URLSearchParams();
  if (tableNumber) params.set("table", tableNumber);
  if (tableToken) params.set("token", tableToken);

  return (
    <>
      {/* Slide-up cart review */}
      {open && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end bg-black/50" onClick={() => setOpen(false)}>
          <div
            className="max-h-[75vh] overflow-auto rounded-t-2xl bg-white dark:bg-[#1e1e1e]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-border dark:border-gray-700 bg-white px-4 py-3 dark:bg-[#1e1e1e]">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Vaša korpa ({count})</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-gray-100 dark:hover:bg-gray-700">
                <X size={20} />
              </button>
            </div>

            <div className="px-4 py-3 space-y-3">
              {items.map((item) => {
                const key = getItemKey(item);
                const unitPrice = getItemPrice(item);
                return (
                  <div key={key} className="flex items-center gap-3">
                    {item.menuItem.image_url && (
                      <img src={item.menuItem.image_url} alt={item.menuItem.name} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate text-gray-900 dark:text-white">{item.menuItem.name}</p>
                      {/* Variant name */}
                      {item.selectedVariantName && (
                        <p className="text-xs text-brand font-medium">{item.selectedVariantName}</p>
                      )}
                      {/* Addon names */}
                      {(item.selectedAddonNames?.length ?? 0) > 0 && (
                        <p className="text-xs text-muted truncate">+ {item.selectedAddonNames.join(", ")}</p>
                      )}
                      {item.notes && (
                        <p className="text-xs text-muted italic truncate">{item.notes}</p>
                      )}
                      <p className="text-sm font-semibold text-brand">
                        {(unitPrice * item.quantity).toFixed(0)} RSD
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => updateQuantity(key, item.quantity - 1)} className="rounded-md border border-border dark:border-gray-600 p-1 hover:bg-gray-100 dark:hover:bg-gray-700">
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold text-gray-900 dark:text-white">{item.quantity}</span>
                      <button onClick={() => updateQuantity(key, item.quantity + 1)} className="rounded-md bg-brand p-1 text-white hover:bg-brand-dark">
                        <Plus size={14} />
                      </button>
                      <button onClick={() => removeItem(key)} className="ml-1 rounded-md p-1 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border dark:border-gray-700 px-4 py-3">
              <div className="flex items-center justify-between mb-3">
                <span className="font-semibold text-gray-900 dark:text-white">Ukupno</span>
                <span className="text-xl font-bold text-brand">{totalPrice.toFixed(0)} RSD</span>
              </div>
              <Link
                href={`/r/${slug}/checkout?${params.toString()}`}
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 font-semibold text-white transition hover:bg-brand-dark"
              >
                Nastavi na porudzbinu
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border dark:border-gray-700 bg-white p-3 dark:bg-[#1a1a1a]">
        <button
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between rounded-xl bg-brand px-5 py-3 font-semibold text-white transition hover:bg-brand-dark"
        >
          <div className="flex items-center gap-2">
            <ShoppingCart size={20} />
            <span>{count} stavki</span>
          </div>
          <span>{totalPrice.toFixed(0)} RSD</span>
        </button>
      </div>
    </>
  );
}
