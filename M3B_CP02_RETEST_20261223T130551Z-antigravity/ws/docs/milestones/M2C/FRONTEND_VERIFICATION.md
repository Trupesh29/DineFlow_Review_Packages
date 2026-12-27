# M2C — Frontend Verification (Ramanam Acceptance)

## 1. Visual Reference Alignment

All M2C UI preserves the DineFlow Phase 13A–13H design system (`#7A2E2E` Burgundy, `#C66A3D` Terracotta, `#F9F5EF` Ivory, `#292521` Charcoal, `#52765C` Sage, `#F7F5F2` Workspace Canvas, Manrope, selective Playfair Display) and existing `--df-*` tokens:
- **Guest (`A01`–`A05`, `A09`):** [GuestTablePage.tsx](../../../apps/guest/src/features/guest-access/pages/GuestTablePage.tsx), [DishDetailSheet.tsx](../../../apps/guest/src/features/menu/DishDetailSheet.tsx), [CartDrawer.tsx](../../../apps/guest/src/features/cart/CartDrawer.tsx), [cartStore.ts](../../../apps/guest/src/features/cart/cartStore.ts), [GuestOrdersView.tsx](../../../apps/guest/src/features/orders/GuestOrdersView.tsx).
- **Waiter (`B05`–`B07`, `B09`):** [WaiterWorkspace.tsx](../../../apps/operations/src/workspaces/waiter/WaiterWorkspace.tsx), [WaiterOrderInboxPanel.tsx](../../../apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx), [WaiterPosPanel.tsx](../../../apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx), [WaiterFloorPanel.tsx](../../../apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx).

## 2. Ramanam Acceptance Screenshots (`docs/milestones/M2C/screenshots/`)

Captured from `pnpm verify:m2c:ramanam` (`20261214T052546Z-24a79609`, `DINEFLOW_DATASET=ramanam`):
- `ramanam-guest-menu-1440.png` — Ramanam guest menu on Table T1 desktop (1440×900)
- `ramanam-guest-menu-390.png` — Ramanam guest menu on Table T1 mobile (390×844)
- `ramanam-mrp-unavailable-390.png` — `Bottled Water` (`PRICE_REQUIRED` / MRP) disabled for ordering (390×844)
- `ramanam-masala-dosa-390.png` — Masala Dosa customization sheet (2 × ₹170 = ₹340)
- `ramanam-fresh-lime-soda-390.png` — Fresh Lime Soda modifier selection (`Sweet`, ₹80)
- `ramanam-guest-cart-390.png` — Guest cart with authoritative ₹420.00 subtotal, ₹10.50 CGST, ₹10.50 SGST, ₹441.00 total
- `ramanam-guest-pending-390.png` — Provisional verification reference (`DF-XXXX`) & pending order
- `ramanam-waiter-inbox-1440.png` — Ramanam Waiter Order Inbox with matching correlation ref & Ramanam items
- `ramanam-guest-orders-accepted-390.png` — Promoted guest order tracking (`ACCEPTED`, `Kitchen: QUEUED`)
- `ramanam-waiter-pos-1440.png` — Staff POS desktop (`South Indian Filter Coffee` ₹80)
- `ramanam-waiter-pos-390.png` — Staff POS mobile (390×844)
- `ramanam-session-summary-1440.png` — Live floor session summary (`₹500.00` consolidated accepted subtotal)
- `ramanam-price-conflict-390.png` — Structured price-change conflict recovery preserving guest cart (390×844)
