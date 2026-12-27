# M3B CP04 — Findings & Deferred Gates

## Independent Disposition of CP04 Findings
| ID | Severity | Status | Evidence |
|---|---|---|---|
| `F-NEW-03` | P2 | **CLOSED (independently verified)** | `red-baseline.log` (4 fail) → `green-standalone.log` (`53/53`), `release-e2e.log` (`@decide`) |
| `F-NEW-07` | P2 | **CLOSED (independently verified)** | `red-baseline.log` (5 fail) → `green-standalone.log` (`53/53`), `int-races-20x.log` (`460/460`) |
| `CP04-P-01` | P2 | **CLOSED (independently verified)** | `red-baseline.log` (2 fail) → `green-standalone.log`, `release-e2e.log` (`@expired`) |
| `CP04-P-02` | P2 | **CLOSED (independently verified)** | `red-baseline.log` (2 fail) → `green-standalone.log`, `int-races-20x.log` (`460/460`) |
| `CP04-P-03` | P2 | **CLOSED (independently verified)** | Included in `F-NEW-07` (`4` locks held before `decidePendingOrder` reads clock; `20×` each edge) |
| `CP04-P-04` | P3 | **CLOSED (independently verified)** | `red-baseline.log` (6 fail across accept/reject/withdraw) → `green-standalone.log`, `int-races-20x.log` |
| `CP04-P-05` | P3 | **CLOSED (independently verified)** | Guest socket receives `'released'`; M3C must not forward `event_outbox.payload.reason` |
| `CP03-F-02` | P3 | **CLOSED (independently verified)** | `red-baseline.log` (2 fail) → `green-standalone.log` (live holder recovers; released/expired counted) |

## New Independent Finding
- **`CP04-R-01` (P3, test-isolation / order-dependence — NOT a product defect):**  
  `apps/api/src/modules/orders/tests/m2c.int.test.ts:639-647` permanently increments `ram-item-rasam` price by `+5000n` paise (`16000n` → `21000n`) in the shared integration DB without restoring it. `release-pending-orders.int.test.ts:176` hardcodes `bill: 16800n` (`16000n` + 5% GST). When Vitest executes `m2c.int.test.ts` before `release-pending-orders.int.test.ts` (as in our independent `api-int-full`), **9/166 tests fail** with `22050n` vs `16800n`.  
  **Recommended action:** Fix in a separate authorized test-hygiene update (e.g., CP05) by computing expected bill from the dish's current `basePriceMinor` or restoring the price in `m2c.int.test.ts`. **Do not modify candidate now.**

## Carried Findings & Release Restrictions
- **`CP03-F-01` (P2, release blocker)** & **`G06` supersession cleanup:** Mandatory **CP05**. Legacy `POST /guest/orders/initial` remains mounted; CP03 and CP04 are **non-deployable**.
- **`CP03-F-03` (P3):** Pair preflight with `prisma migrate status` and constraint checks before cutover.
- **`R04I-C-02`:** M3D (DB-backed order numbering). **`R04I-C-04`:** M3E (visit-scoped carts). **`R04F-A13`:** M3F (logout). **`RAM-UPG-F01` / `M3-G-REG-04`:** M3G (load repeats & full M1/M2 gates). **`G05-REQ-11`:** M4.
- **M3C privacy constraint:** Never forward `event_outbox.payload.reason` for `guest.revoked` to guest rooms.
- **Open verification gaps:** Independent CP03 base negative control (`a30c4a6`), actual staff UI recovery for `CP03-F-01`, physical phones/printed QR, response-time comparison, full M1/M2 gates, and load repeats.
