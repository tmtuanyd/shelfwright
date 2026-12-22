"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_CODE_LENGTH } from "@/domain/code";
import type { CartItem } from "@/contracts/api";

export const MAX_QUANTITY = 20;
const MAX_LINES = 20;
const STORAGE_KEY = "shelfwright-cart";

type CartState = {
  items: CartItem[];
  /** False until the saved cart has been read, so an empty cart is not shown too early. */
  isLoaded: boolean;
  /** Returns false when the cart is full. */
  add: (design: string) => boolean;
  setQuantity: (design: string, quantity: number) => void;
  remove: (design: string) => void;
  clear: () => void;
};

/** Only designs and quantities. Prices always come from the server. */
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isLoaded: false,
      add: (design) => {
        const { items } = get();
        const known = items.find((item) => item.design === design);
        if (known) {
          if (known.quantity >= MAX_QUANTITY) return false;
          get().setQuantity(design, known.quantity + 1);
          return true;
        }
        if (items.length >= MAX_LINES) return false;
        set({ items: [...items, { design, quantity: 1 }] });
        return true;
      },
      setQuantity: (design, quantity) => set({ items: get().items.map((item) => (item.design === design ? { ...item, quantity } : item)) }),
      remove: (design) => set({ items: get().items.filter((item) => item.design !== design) }),
      clear: () => set({ items: [] }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      partialize: ({ items }) => ({ items }),
      merge: (saved, current) => ({ ...current, items: readItems(saved), isLoaded: true }),
      // The server has no cart. Reading it after hydration keeps the first render identical.
      skipHydration: true,
    },
  ),
);

/**
 * Storage belongs to the visitor, so it is checked like any other input. By hand, because the
 * header needs the cart on every page and Zod added 17 kB to the first load.
 */
function readItems(saved: unknown): CartItem[] {
  if (typeof saved !== "object" || saved === null || !("items" in saved) || !Array.isArray(saved.items)) return [];
  return saved.items.filter(isCartItem).slice(0, MAX_LINES);
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null || !("design" in value) || !("quantity" in value)) return false;
  const { design, quantity } = value;
  const isDesignCode = typeof design === "string" && design.length > 0 && design.length <= MAX_CODE_LENGTH;
  return isDesignCode && typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY;
}

/** Loads the saved cart, and follows changes made in other tabs. */
export function useCartSync(): void {
  useEffect(() => {
    void useCart.persist.rehydrate();
    const follow = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) void useCart.persist.rehydrate();
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);
}
