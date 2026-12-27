# M2C — Ordering & Pricing Verification

## 1. Authoritative Quotation Engine (`MenuQuotationService`)

Implemented in `apps/api/src/modules/menu/menu-quotation.service.ts` and shared across:
- `POST /guest/orders/quote`
- `POST /guest/orders/initial`
- `POST /guest/orders`
- `POST /staff/sessions/:id/pos-quote`
- `OrderAcceptanceService.acceptPendingOrderInTx`
- `OrderAcceptanceService.createAndAcceptPosOrderInTx`

### Validations Enforced
- Restaurant ownership, active category, active item, active kitchen station, `available === true`.
- `pricingStatus === 'FIXED'` (rejects `PRICE_REQUIRED` items such as `Bottled Water` and `Aerated Soft Drinks` with `409 PRICE_CONFIGURATION_REQUIRED`).
- Variant ownership and active status.
- Modifier option ownership, active status, duplicate option rejection, and `minSelect..maxSelect` per group (`422 INVALID_MENU_SELECTION`).
- Pricing version conflict detection (`409 PRICE_CHANGED`).
- `MenuItem` `FOR UPDATE` row locking in `MenuService` mutations and `OrderAcceptanceService` (`ORDER BY id ASC`).

## 2. Integer-Paise & G04 Demonstration Tax Verification

- **Unit Tests (`apps/api/src/modules/orders/tests/m2c.unit.test.ts`):** `4/4` passed.
  - Verified `calculateConsolidatedTax(80000n, 250, 250)` → `cgstMinor = 2000n`, `sgstMinor = 2000n`, `totalMinor = 84000n`.
  - Verified half-up boundary (`20n * 250` → `1n`; `19n * 250` → `0n`).
  - Verified consolidated vs per-order rounding (`2 × 1020n` → `51n` consolidated vs `52n` summed).
- **Ramanam E2E Acceptance (`pnpm verify:m2c:ramanam`):**
  - `2 × Masala Dosa` (`₹170` each = `₹340`) + `1 × Fresh Lime Soda (Ginger/Sweet/Salty)` with `Sweet` (`₹80`) → Subtotal `₹420.00`, Demo CGST `₹10.50`, Demo SGST `₹10.50`, Total `₹441.00`.
  - Staff POS `1 × South Indian Filter Coffee` (`₹80`) on same session → Consolidated Subtotal `₹500.00` (`50000`), Demo CGST `₹12.50` (`1250`), Demo SGST `₹12.50` (`1250`), Consolidated Total `₹525.00` (`52500`).
