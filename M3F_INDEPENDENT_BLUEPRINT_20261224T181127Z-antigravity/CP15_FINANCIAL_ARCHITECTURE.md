# CP15 — Financial & Receipt Numbering Architecture (R1)

## Source Verification
- **Generator:** `apps/api/src/modules/billing/billing.service.ts:59-63` — `RCP-${YYYYMMDD}-${6-hex}` (UTC date, 24 random bits = 16.7M/day).
- **Two callers:** `settleBill` (line `1271`), `resolveUncertainty` (line `1961`).
- **Constraints (`prisma/schema.prisma:918-930`):**
  - `@@unique([restaurantId, receiptNumber])` — target conflict constraint
  - `paymentId @unique` — **must continue to fail loudly**
  - `@@unique([paymentId, billId, restaurantId])` — **must continue to fail loudly**
- **Non-fiscal notice:** `billing.service.ts:46-47` (`NON_FISCAL_DEMONSTRATION_NOTICE`). Registry requires collision safety, not gapless fiscal sequence.

## Options Comparison
| Option | Verdict | Rationale |
|---|---|---|
| **1. Conflict-safe insert + bounded retry (5x)** | **RECOMMENDED** | Zero migration, zero sequence, preserves format & M3D/M3E compatibility |
| 2. More random bits | Rejected | Reduces probability but cannot pass deterministic collision test (`MF-01`) |
| 3. PostgreSQL sequence | Rejected | Adds migration, privileges, and a second Q01 cutover obligation with no requirement |
| 4. Per-restaurant counter row | Rejected | Serializes all settlements and introduces new lock/deadlock ordering |

## PostgreSQL Transaction Safety (Critical)
- A `UNIQUE` violation (`SQLSTATE 23505` / Prisma `P2002`) **aborts the entire PostgreSQL interactive transaction**. Catching it in JS and issuing another Prisma query fails with `25P02`.
- **Safe design:** Parameterized raw SQL helper `billing/receipt-number.ts`:
  ```sql
  INSERT INTO receipts (id, restaurant_id, bill_id, payment_id, receipt_number, status, snapshot_json, issued_at)
  VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 'EFFECTIVE', $6::jsonb, $7)
  ON CONFLICT (restaurant_id, receipt_number) DO NOTHING
  RETURNING id, receipt_number, ...
  ```
- Generate `id` with `crypto.randomUUID()`. Only `(restaurant_id, receipt_number)` conflicts are retried (max 5 attempts). Exhaustion throws `503 RECEIPT_NUMBER_UNAVAILABLE` and rolls back the entire payment transaction cleanly so the cashier can retry with the same idempotency key.
- Audit log, receipt snapshot, and response must use the **exact stored `receiptNumber`**.

## Mandatory Future Verification
- `MF-01`..`MF-07`, `MF-08`, `MF-09`..`MF-14`, `MF-39` (**fresh T1–T8** because payment code changes: `256,726` paise, `9` receipts, clean oracle `EXACT`, `+1 paisa` T5 `DIFFERS`).
- Strengthen weak accepted test `m2e.int.test.ts:1067` (`M3F-N-04`) to assert **both** concurrent identical requests return `201` with the **same receipt**.
- Retain `M3F-N-06` (UTC receipt date) as **P4** unless owner specifies local business-date semantics.
