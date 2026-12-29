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
  /** a match from Spin Your Glow. The server reads its pieces and its discount from the saved spin: these are for showing */
  glow?: {
    spin: string; choice: number;
    /** the name for the gift card */
    to?: string;
    /** % off in the price ("For Myself") */
    percent?: number;
    /** sold as one of the shop's bundles, with that bundle's price */
    set?: boolean;
    pieces: { variantId: string; name: string; nameAr?: string; image: string }[];
  };
}

/** How many products a line of the cart is (a match is several) */
export const piecesIn = (i: CartItem) => i.quantity * (i.glow?.pieces.length ?? 1);
/** ...and how many of them count for "buy 2, get 1 free": bundles have their own price, so they don't */
export const ownPiecesIn = (i: CartItem) => (i.bundleId || i.glow?.set ? 0 : piecesIn(i));
const glowKey = (i: CartItem) => (i.glow ? `${i.glow.spin}:${i.glow.choice}` : undefined);
/** The line that holds the free piece of the order */
export const freeRowOf = (items: CartItem[], free: { variantId: string; match?: string }) =>
  items.find((i) => (free.match ? glowKey(i) === free.match : !i.bundleId && !i.glow && i.variantId === free.variantId));
/** From the price check: what one of a match costs today, and the discount that is in it */
type Matches = Record<string, { price: number; percent: number }>;
export const matchOf = (i: CartItem, matches?: Matches) => { const k = glowKey(i); return k ? matches?.[k] : undefined; };

/** The cart as the price check (/api/checkout/quote) expects it */
export const toQuoteItems = (items: CartItem[]) =>
  items.map((i) =>
    i.glow
      ? { glow: { spin: i.glow.spin, choice: i.glow.choice, to: i.glow.to }, quantity: i.quantity }
      : i.bundleId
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
  /** today's prices by variant, and by bundleKey for bundles (a sale can start or end while a piece waits in the cart) */
  setPrices: (prices: Record<string, number>, matches?: Matches) => void;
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
          const keyOf = (i: Omit<CartItem, "id">) => {
            if (i.glow) return `glow-${i.glow.spin}-${i.glow.choice}-${i.glow.to ?? ""}`; // the same match for two people = two gift cards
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

      setPrices: (prices, matches) => {
        const { items } = get();
        const now = (i: CartItem): CartItem => {
          const m = matchOf(i, matches);
          if (i.glow) return m ? { ...i, price: m.price, glow: { ...i.glow, percent: m.percent } } : i;
          return prices[i.variantId] === undefined ? i : { ...i, price: prices[i.variantId] };
        };
        const stale = (i: CartItem) => { const n = now(i); return n.price !== i.price || (n.glow?.percent ?? 0) !== (i.glow?.percent ?? 0); };
        // every set() saves the whole cart: only do it for a real change, or an old tab overwrites what was added in another one
        if (items.some(stale)) set({ items: items.map((i) => (stale(i) ? now(i) : i)) });
      },

      clearCart: () => set({ items: [], gifts: [] }),

      total: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      packagingTotal: () => get().items.reduce((sum, i) => sum + (i.packagingPrice || 0) * i.quantity, 0),
    }),
    { name: "urpiece-cart" }
  )
);
