# M3E Source & Dependency Map (Frozen HEAD `04330d63`)

- `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx:66` — single in-memory `cart` state (move to visit-keyed persistent store).
- `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx:96` — `openTables.find(...) ?? openTables[0]` fallback (remove when ≥2 open visits).
- `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx:132` — `expectedPricingVersion: c.pricingVersion` (`PF-01` P2 price-change dead end).
- `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx:175` — `if (onScreen.current.sessionId === sessionId) setCart((current) => withoutSent(current, lines))` (remaining `R04I-C-04` A→B→A bug).
- `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx:89,313-321` — floor load failure renders as `"No active OPEN dining sessions found"` (`PF-02`).
- `apps/operations/src/features/waiter-pos/posSubmission.ts:16-42` — `localStorage` submission record per visit; **missing Web Lock**; **unguarded `JSON.parse`** on lines 20 & 41.
- `apps/guest/src/features/cart/orderSubmission.ts:45-60` — reference Web Lock pattern (`navigator.locks.request(..., { ifAvailable: true })`).
- `packages/contracts/src/orders/index.ts` — `normalizeNote` & `NOTE_MAX_LENGTH = 240` already shared (zero contract change needed).
- `apps/api/src/modules/menu/menu-quotation.service.ts` — already applies `normalizeNote` after request hash (zero API change needed).
