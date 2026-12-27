# IR07 & IR08 — Notes, Guest Privacy, Price Recovery & Accessibility Review

## Assessment: ACCEPTED (with retained finding `CP14-F-01`)
- **Allergy notice (`OD-E5`):** Exact string verified in `LineNote.tsx` and bound via `aria-describedby` (`@kitchen` PASS).
- **Normalization & limits:** `normalizeNote` trims/collapses whitespace, strips control/bidi chars, preserves Devanagari ZWJ and emoji, accepts 240 chars, refuses 241 with `400 VALIDATION_ERROR`.
- **Distinct notes & empty omission:** Same dish with different notes creates distinct `lineKey` entries and distinct kitchen tickets; empty note omits `instructions` completely (`@kitchen` PASS).
- **Privacy filter:** Staff notes reach only floor staff and assigned kitchen station; excluded from guest APIs, guest WebSocket frames, cashier bill/orders, receipts, `audit_logs`, `operational_events`, and `bill_items` (`pos-orders.int.test.ts` + `@kitchen` PASS; `guest-notes.int.test.ts` 9/9 PASS).
- **Price recovery (`PF-01`):** Stale pricing version is refused with `409`; UI displays old vs new per-line and subtotal prices and requires explicit `Use the new prices` acceptance before enabling Confirm (`@price` PASS).
- **Keyboard & viewport (`PF-04`/`PF-06`):** Full keyboard-only entry at `390x844`, `OptionsDialog` focus trap + Escape restore, and reason/check visible beside Confirm across `320..1440px` (`@keys`, `@reason` PASS).
- **Confirmed non-blocking finding `CP14-F-01`:** `apps/api/src/modules/menu/menu.service.ts` emits `menu.availability_changed` (line 700) but emits no `menu.*` operational event on price edits (`priceChanged`, line 350). Staff discover price changes on next quote or on `409` refusal.
