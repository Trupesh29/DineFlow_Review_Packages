import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { orphanAllSubmissions, orphanSubmission } from './submission.ts';

export interface CartLineItem {
  lineKey: string;
  menuItemId: string;
  menuItemName: string;
  variantId: string | null;
  variantName: string | null;
  modifierOptionIds: string[];
  modifierNames: string[];
  quantity: number;
  unitPriceMinor: string;
  pricingVersion: number;
  instructions: string | null;
}

interface CartState {
  cartsByScope: Record<string, CartLineItem[]>;
  /** Carts saved before signed-in visits were recorded (store version 0): any may be a signed-in guest's. */
  unrecordedScopes: string[];
  markRecorded: (scopeKey: string) => void;
  addOrMergeLine: (scopeKey: string, line: Omit<CartLineItem, 'lineKey'>) => void;
  replaceLine: (scopeKey: string, oldLineKey: string, nextLine: Omit<CartLineItem, 'lineKey'>) => void;
  updateQuantity: (scopeKey: string, lineKey: string, delta: number) => void;
  removeLine: (scopeKey: string, lineKey: string) => void;
  syncItemPricingVersions: (scopeKey: string, updates: Array<{ menuItemId: string; pricingVersion: number; unitPriceMinor?: string }>) => void;
  /** Take out what an order now holds; anything added or increased since stays. */
  removeSent: (scopeKey: string, sent: Array<{ lineKey: string; quantity: number }>) => void;
  clearScope: (scopeKey: string) => void;
  clearAll: () => void;
}

export function buildCartLineKey(input: {
  menuItemId: string;
  variantId: string | null;
  modifierOptionIds: string[];
  instructions: string | null;
}): string {
  const sortedMods = [...input.modifierOptionIds].sort().join(',');
  const normInstr = (input.instructions ?? '').trim();
  return `${input.menuItemId}::${input.variantId ?? 'BASE'}::${sortedMods}::${normInstr}`;
}

export function buildCartScopeKey(qrId: string, observedSessionId: string | null): string {
  return `${qrId}::${observedSessionId ?? 'NONE'}`;
}

export const useGuestCartStore = create<CartState>()(
  persist(
    (set) => ({
      cartsByScope: {},
      unrecordedScopes: [],

      markRecorded: (scopeKey) =>
        set((state) => ({ unrecordedScopes: state.unrecordedScopes.filter((s) => s !== scopeKey) })),

      addOrMergeLine: (scopeKey, line) =>
        set((state) => {
          const existing = state.cartsByScope[scopeKey] ?? [];
          const lineKey = buildCartLineKey(line);
          const idx = existing.findIndex((l) => l.lineKey === lineKey);
          let next: CartLineItem[];
          if (idx >= 0) {
            next = existing.map((l, i) =>
              i === idx
                ? {
                    ...l,
                    quantity: Math.min(20, l.quantity + line.quantity),
                    unitPriceMinor: line.unitPriceMinor,
                    pricingVersion: line.pricingVersion,
                  }
                : l,
            );
          } else {
            next = [...existing, { ...line, lineKey }];
          }
          return { cartsByScope: { ...state.cartsByScope, [scopeKey]: next } };
        }),

      replaceLine: (scopeKey, oldLineKey, nextLine) =>
        set((state) => {
          const existing = state.cartsByScope[scopeKey] ?? [];
          const newKey = buildCartLineKey(nextLine);
          const filtered = existing.filter((l) => l.lineKey !== oldLineKey);
          const mergeIdx = filtered.findIndex((l) => l.lineKey === newKey);
          let next: CartLineItem[];
          if (mergeIdx >= 0) {
            next = filtered.map((l, i) =>
              i === mergeIdx
                ? {
                    ...l,
                    quantity: Math.min(20, l.quantity + nextLine.quantity),
                    unitPriceMinor: nextLine.unitPriceMinor,
                    pricingVersion: nextLine.pricingVersion,
                  }
                : l,
            );
          } else {
            next = [...filtered, { ...nextLine, lineKey: newKey }];
          }
          return { cartsByScope: { ...state.cartsByScope, [scopeKey]: next } };
        }),

      updateQuantity: (scopeKey, lineKey, delta) =>
        set((state) => {
          const existing = state.cartsByScope[scopeKey] ?? [];
          const next = existing
            .map((l) => (l.lineKey === lineKey ? { ...l, quantity: l.quantity + delta } : l))
            .filter((l) => l.quantity > 0)
            .map((l) => ({ ...l, quantity: Math.min(20, l.quantity) }));
          return { cartsByScope: { ...state.cartsByScope, [scopeKey]: next } };
        }),

      removeLine: (scopeKey, lineKey) =>
        set((state) => {
          const existing = state.cartsByScope[scopeKey] ?? [];
          return {
            cartsByScope: {
              ...state.cartsByScope,
              [scopeKey]: existing.filter((l) => l.lineKey !== lineKey),
            },
          };
        }),

      syncItemPricingVersions: (scopeKey, updates) =>
        set((state) => {
          const existing = state.cartsByScope[scopeKey] ?? [];
          const byId = new Map(updates.map((u) => [u.menuItemId, u]));
          const next = existing.map((l) => {
            const u = byId.get(l.menuItemId);
            if (!u) return l;
            return {
              ...l,
              pricingVersion: u.pricingVersion,
              ...(u.unitPriceMinor !== undefined ? { unitPriceMinor: u.unitPriceMinor } : {}),
            };
          });
          return { cartsByScope: { ...state.cartsByScope, [scopeKey]: next } };
        }),

      removeSent: (scopeKey, sent) =>
        set((state) => {
          if (!state.cartsByScope[scopeKey]) return state;
          const taken = new Map(sent.map((l) => [l.lineKey, l.quantity]));
          const next = (state.cartsByScope[scopeKey] ?? [])
            .map((l) => ({ ...l, quantity: l.quantity - (taken.get(l.lineKey) ?? 0) }))
            .filter((l) => l.quantity > 0);
          return { cartsByScope: { ...state.cartsByScope, [scopeKey]: next } };
        }),

      clearScope: (scopeKey) => {
        set((state) => {
          const carts = { ...state.cartsByScope };
          delete carts[scopeKey];
          return {
            cartsByScope: carts,
            unrecordedScopes: state.unrecordedScopes.filter((s) => s !== scopeKey),
          };
        });
        orphanSubmission(scopeKey);
      },

      clearAll: () => {
        set({ cartsByScope: {}, unrecordedScopes: [] });
        orphanAllSubmissions();
      },
    }),
    {
      name: 'dineflow-guest-cart-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as CartState;
        return version === 0 ? { ...state, unrecordedScopes: Object.keys(state.cartsByScope ?? {}) } : state;
      },
    },
  ),
);

// Keep tabs of one browser on the same cart, so a stale tab cannot send what another has already sent.
window.addEventListener('storage', (event) => {
  if (event.key === 'dineflow-guest-cart-v1') void useGuestCartStore.persist.rehydrate();
});
