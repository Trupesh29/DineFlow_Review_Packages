# Risk and scope (R2)

| File | Change |
|---|---|
| `packages/contracts/src/orders/index.ts` | `normalizeNote`, `NOTE_MAX_LENGTH`; the request schema is unchanged |
| `apps/api/src/modules/menu/menu-quotation.service.ts` | Uses the rule, after the request hash is made |
| `apps/api/src/modules/orders/orders.service.ts` | The guest's list withholds notes that staff wrote |
| `apps/guest/src/features/cart/cartStore.ts`, `menu/DishDetailSheet.tsx`, `cart/CartDrawer.tsx`, `orders/GuestOrdersView.tsx`, `menu/noteNotice.ts` | Clean note, notice, own notes |
| `apps/guest/src/features/service/GuestServiceView.tsx` | Ignores the second tap of a double tap |
| Tests, `apps/api/package.json`, `m3b-registry.mjs` | 34 new checks and 3 browser journeys, registered |

The rule (M3-U-NOTE-01, D-18): blanks of any kind become one space; control characters and direction overrides are removed; Indic joiners stay; 240 characters. A note with nothing visible is no note. Old notes are never rewritten.

No price, tax, schema, dependency or staff screen change.
