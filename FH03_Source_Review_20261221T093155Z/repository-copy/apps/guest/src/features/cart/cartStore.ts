import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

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
  addOrMergeLine: (scopeKey: string, line: Omit<CartLineItem, 'lineKey'>) => void;
  replaceLine: (scopeKey: string, oldLineKey: string, nextLine: Omit<CartLineItem, 'lineKey'>) => void;
  updateQuantity: (scopeKey: string, lineKey: string, delta: number) => void;
  removeLine: (scopeKey: string, lineKey: string) => void;
  syncItemPricingVersions: (scopeKey: string, updates: Array<{ menuItemId: string; pricingVersion: number; unitPriceMinor?: string }>) => void;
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

      clearScope: (scopeKey) =>
        set((state) => {
          const copy = { ...state.cartsByScope };
          delete copy[scopeKey];
          return { cartsByScope: copy };
        }),

      clearAll: () => set({ cartsByScope: {} }),
    }),
    {
      name: 'dineflow-guest-cart-v1',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
