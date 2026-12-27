import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  productNameAr?: string;
  variantNameAr?: string;
  price: number;
  image: string;
  quantity: number;
  /** set for bundles: the bundle and the option chosen for each of its items */
  bundleId?: string;
  selections?: Record<string, string>;
  /** optional gift box / wrapping (price is per unit and not discounted) */
  /** chosen packaging (one or more). packagingId is how older carts stored a single choice */
  packagingIds?: string[];
  packagingId?: string;
  /** names joined with ", " and the price per unit with each package's free rule applied */
  packagingName?: string;
  packagingNameAr?: string;
  packagingPrice?: number;
}

/** The cart as the price check (/api/checkout/quote) expects it */
export const toQuoteItems = (items: CartItem[]) =>
  items.map((i) =>
    i.bundleId
      ? { bundleId: i.bundleId, selections: i.selections, quantity: i.quantity }
      : { variantId: i.variantId, quantity: i.quantity, packagingIds: i.packagingIds ?? (i.packagingId ? [i.packagingId] : []) }
  );

interface CartStore {
  items: CartItem[];
  /** the free gifts the customer picked (variant ids). They are not items: no price, no quantity */
  gifts: string[];
  setGifts: (variantIds: string[]) => void;
  addItem: (item: Omit<CartItem, "id">) => void;
  removeItem: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  /** today's prices by variant (a sale can start or end while a piece waits in the cart) */
  setPrices: (prices: Record<string, number>) => void;
  clearCart: () => void;
  total: () => number;
  packagingTotal: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      gifts: [],
      setGifts: (gifts) => set({ gifts }),

      addItem: (item) => {
        set((state) => {
          const keyOf = (i: { productId: string; variantId: string; packagingIds?: string[]; packagingId?: string }) => {
            const ids = [...(i.packagingIds ?? (i.packagingId ? [i.packagingId] : []))].sort();
            return `${i.productId}-${i.variantId}${ids.length ? `-${ids.join("+")}` : ""}`;
          };
          const key = keyOf(item);
          const existing = state.items.find((i) => keyOf(i) === key);
          if (existing) {
            return {
              items: state.items.map((i) =>
                keyOf(i) === key
                  ? { ...i, quantity: i.quantity + item.quantity }
                  : i
              ),
            };
          }
          return {
            items: [...state.items, { ...item, id: key }],
          };
        });
      },

      removeItem: (id) =>
        set((state) => ({ items: state.items.filter((i) => i.id !== id) })),

      updateQty: (id, qty) =>
        set((state) => ({
          items:
            qty <= 0
              ? state.items.filter((i) => i.id !== id)
              : state.items.map((i) => (i.id === id ? { ...i, quantity: qty } : i)),
        })),

      setPrices: (prices) => {
        const { items } = get();
        const stale = (i: CartItem) => !i.bundleId && prices[i.variantId] !== undefined && prices[i.variantId] !== i.price;
        // every set() saves the whole cart: only do it for a real change, or an old tab overwrites what was added in another one
        if (items.some(stale)) set({ items: items.map((i) => (stale(i) ? { ...i, price: prices[i.variantId] } : i)) });
      },

      clearCart: () => set({ items: [], gifts: [] }),

      total: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      packagingTotal: () => get().items.reduce((sum, i) => sum + (i.packagingPrice || 0) * i.quantity, 0),
    }),
    { name: "urpiece-cart" }
  )
);
