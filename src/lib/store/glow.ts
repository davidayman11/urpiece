import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GlowFilters, GlowState } from "@/lib/glow/server";

/**
 * Spin Your Glow in this browser: the email, the choices and the last matches, so they are there straight away.
 * The database has the real count; it is asked every time the page opens.
 */
interface GlowStore {
  email: string;
  state: GlowState | null;
  /** how far this phone's clock is behind the shop's (0 = right) */
  skew: number;
  filters: Partial<GlowFilters>;
  /** the name for the gift card. It stays in this browser until a gift is ordered */
  to: string;
  setEmail: (email: string) => void;
  setState: (state: GlowState) => void;
  setFilters: (f: Partial<GlowFilters>) => void;
  setTo: (to: string) => void;
  /** put a heart on a match, or take it off */
  mark: (spin: string, choice: number, on: boolean) => void;
}

export const useGlowStore = create<GlowStore>()(
  persist(
    (set) => ({
      email: "", state: null, skew: 0, filters: {}, to: "",
      setEmail: (email) => set((s) => (email === s.email ? s : { email, state: null })),
      setState: (state) => { const off = state.now - Date.now(); set({ state, skew: Math.abs(off) > 90_000 ? off : 0 }); },
      setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
      setTo: (to) => set({ to }),
      mark: (spin, choice, on) => set(({ state }) => ({ state: state && { ...state, spins: state.spins.map((s) => (s.id !== spin ? s : { ...s, choices: s.choices.map((c) => (c.i === choice ? { ...c, saved: on } : c)) })) } })),
    }),
    { name: "urpiece-glow" }
  )
);

/** What was saved, as it is right now: after midnight the spins are new, and only the matches with a heart stay */
export function currentState(state: GlowState | null, now: number): GlowState | null {
  if (!state || now < state.resetAt) return state;
  return { ...state, used: 0, spins: state.spins.map((s) => ({ ...s, today: false })).filter((s) => s.choices.some((c) => c.saved)) };
}
