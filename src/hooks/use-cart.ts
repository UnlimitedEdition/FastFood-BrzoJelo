"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MenuItem } from "@/lib/types/database";

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes: string;
}

interface CartState {
  items: CartItem[];
  restaurantId: string | null;
  addItem: (item: MenuItem) => void;
  removeItem: (menuItemId: string) => void;
  updateQuantity: (menuItemId: string, quantity: number) => void;
  updateNotes: (menuItemId: string, notes: string) => void;
  clearCart: () => void;
  total: () => number;
  itemCount: () => number;
}

const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      restaurantId: null,

      addItem: (menuItem: MenuItem) => {
        const { items } = get();
        const existing = items.find((i) => i.menuItem.id === menuItem.id);
        if (existing) {
          set({
            items: items.map((i) =>
              i.menuItem.id === menuItem.id
                ? { ...i, quantity: i.quantity + 1 }
                : i
            ),
            restaurantId: menuItem.restaurant_id,
          });
        } else {
          set({
            items: [...items, { menuItem, quantity: 1, notes: "" }],
            restaurantId: menuItem.restaurant_id,
          });
        }
      },

      removeItem: (menuItemId: string) => {
        set({ items: get().items.filter((i) => i.menuItem.id !== menuItemId) });
      },

      updateQuantity: (menuItemId: string, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(menuItemId);
          return;
        }
        set({
          items: get().items.map((i) =>
            i.menuItem.id === menuItemId ? { ...i, quantity } : i
          ),
        });
      },

      updateNotes: (menuItemId: string, notes: string) => {
        set({
          items: get().items.map((i) =>
            i.menuItem.id === menuItemId ? { ...i, notes } : i
          ),
        });
      },

      clearCart: () => set({ items: [], restaurantId: null }),

      total: () =>
        get().items.reduce(
          (sum, i) => sum + Number(i.menuItem.price) * i.quantity,
          0
        ),

      itemCount: () =>
        get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    { name: "brzojelo-cart" }
  )
);

// Hydration-safe hook — waits for client mount before reading persisted state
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

  return store;
}
