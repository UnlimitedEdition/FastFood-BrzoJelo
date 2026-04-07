"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MenuItem } from "@/lib/types/database";

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes: string;
  // Variant support
  selectedVariantId: string | null;
  selectedVariantName: string | null;
  selectedVariantPrice: number; // 0 = use menuItem.price
  // Addon support
  selectedAddonIds: string[];
  selectedAddonNames: string[];
  selectedAddonsPrice: number;
}

// Unique key for cart item: same item with different variant/addons = different cart entry
function cartItemKey(menuItemId: string, variantId: string | null, addonIds: string[]): string {
  return `${menuItemId}|${variantId || ""}|${[...(addonIds || [])].sort().join(",")}`;
}

// Ensure old cart items from localStorage have all required fields
function sanitizeCartItem(item: CartItem): CartItem {
  return {
    ...item,
    selectedVariantId: item.selectedVariantId ?? null,
    selectedVariantName: item.selectedVariantName ?? null,
    selectedVariantPrice: item.selectedVariantPrice ?? 0,
    selectedAddonIds: item.selectedAddonIds ?? [],
    selectedAddonNames: item.selectedAddonNames ?? [],
    selectedAddonsPrice: item.selectedAddonsPrice ?? 0,
    notes: item.notes ?? "",
  };
}

function getItemKey(item: CartItem): string {
  const safe = sanitizeCartItem(item);
  return cartItemKey(safe.menuItem.id, safe.selectedVariantId, safe.selectedAddonIds);
}

function getItemPrice(item: CartItem): number {
  const safe = sanitizeCartItem(item);
  const base = safe.selectedVariantPrice > 0 ? safe.selectedVariantPrice : Number(safe.menuItem.price);
  return base + (safe.selectedAddonsPrice || 0);
}

export interface AddItemOptions {
  variantId?: string | null;
  variantName?: string | null;
  variantPrice?: number;
  addonIds?: string[];
  addonNames?: string[];
  addonsPrice?: number;
}

interface CartState {
  items: CartItem[];
  restaurantId: string | null;
  addItem: (item: MenuItem, opts?: AddItemOptions) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  updateNotes: (key: string, notes: string) => void;
  clearCart: () => void;
  total: () => number;
  itemCount: () => number;
}

const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      restaurantId: null,

      addItem: (menuItem: MenuItem, opts?: AddItemOptions) => {
        const { items } = get();
        const variantId = opts?.variantId || null;
        const addonIds = opts?.addonIds || [];
        const key = cartItemKey(menuItem.id, variantId, addonIds);

        const existing = items.find((i) => getItemKey(i) === key);
        if (existing) {
          set({
            items: items.map((i) =>
              getItemKey(i) === key ? { ...i, quantity: i.quantity + 1 } : i
            ),
            restaurantId: menuItem.restaurant_id,
          });
        } else {
          set({
            items: [
              ...items,
              {
                menuItem,
                quantity: 1,
                notes: "",
                selectedVariantId: variantId,
                selectedVariantName: opts?.variantName || null,
                selectedVariantPrice: opts?.variantPrice || 0,
                selectedAddonIds: addonIds,
                selectedAddonNames: opts?.addonNames || [],
                selectedAddonsPrice: opts?.addonsPrice || 0,
              },
            ],
            restaurantId: menuItem.restaurant_id,
          });
        }
      },

      removeItem: (key: string) => {
        set({ items: get().items.filter((i) => getItemKey(i) !== key) });
      },

      updateQuantity: (key: string, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(key);
          return;
        }
        set({
          items: get().items.map((i) =>
            getItemKey(i) === key ? { ...i, quantity } : i
          ),
        });
      },

      updateNotes: (key: string, notes: string) => {
        set({
          items: get().items.map((i) =>
            getItemKey(i) === key ? { ...i, notes } : i
          ),
        });
      },

      clearCart: () => set({ items: [], restaurantId: null }),

      total: () =>
        get().items.reduce((sum, i) => sum + getItemPrice(i) * i.quantity, 0),

      itemCount: () =>
        get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    {
      name: "brzojelo-cart",
      version: 1,
      migrate: (persisted: unknown) => {
        const state = persisted as CartState;
        return {
          ...state,
          items: (state.items || []).map(sanitizeCartItem),
        };
      },
    }
  )
);

// Export helpers
export { getItemKey, getItemPrice };

// Hydration-safe hook
export function useCart() {
  const store = useCartStore();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return {
      ...store,
      items: [],
      total: () => 0,
      itemCount: () => 0,
    };
  }

  return {
    ...store,
    items: store.items.map(sanitizeCartItem),
  };
}
