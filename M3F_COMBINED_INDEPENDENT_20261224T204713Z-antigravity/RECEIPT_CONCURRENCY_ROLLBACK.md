# CP15 — Receipt Concurrency, Rollback & Financial Safety

## Assessment: PASS (`FRESH_INDEPENDENT`)
- **Implementation (`apps/api/src/modules/billing/receipt-number.ts`):**
  - Parameterized raw SQL `INSERT INTO receipts (...) VALUES (...) ON CONFLICT (restaurant_id, receipt_number) DO NOTHING RETURNING id` using `crypto.randomUUID()` and explicit casts (`::"ReceiptStatus"`, `::jsonb`, `::timestamptz AT TIME ZONE 'UTC'`).
  - Strictly targets `(restaurant_id, receipt_number)` only — `payment_id` and `(payment_id, bill_id, restaurant_id)` continue to fail loudly.
  - `ATTEMPTS = 6` (1 initial + 5 retries); exhaustion throws `503 RECEIPT_NUMBER_UNAVAILABLE` and rolls back the entire payment transaction atomically. Zero migration, zero sequence.
- **Fresh independent runs:**
  - `receipt-number.int.test.ts`: **12/12 PASS** (`44s`) — collision recovery, 6-attempt exhaustion rollback, concurrent collisions, cross-restaurant uniqueness.
  - `order-races.int.test.ts`: **8/8 PASS** (`22s`) — deterministic `SYNC-05` checkout/order/accept races.
  - `m2e.int.test.ts`: **5/5 PASS** (`19s`) — confirmed `M3F-N-04` assertion strengthened (`expect([r1.status, r2.status]).toEqual([201, 201]); expect(await r2.json()).toEqual(await r1.json());`).
  - `checkout-payment.spec.ts`: **3/3 PASS** (`@race`, `@late`, `@turnover`).
