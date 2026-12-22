"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";
import { cartItemSchema, type CartItem } from "@/contracts/api";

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
      // Storage belongs to the visitor, so it is checked like any other input.
      merge: (saved, current) => {
        const parsed = z.object({ items: z.array(cartItemSchema).max(MAX_LINES) }).safeParse(saved);
        return { ...current, items: parsed.success ? parsed.data.items : [], isLoaded: true };
      },
      // The server has no cart. Reading it after hydration keeps the first render identical.
      skipHydration: true,
    },
  ),
);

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
