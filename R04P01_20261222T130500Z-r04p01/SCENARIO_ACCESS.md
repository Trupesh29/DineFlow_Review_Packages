# Scenario Access & Credentials (RESTRICTED — LOCAL AUDIT ONLY)

> **Security Notice:** Temporary synthetic credentials for the isolated R04 audit instance (`http://127.0.0.1:8090`) only. Do not copy into public reports or commit to git.

## 1. Temporary Staff Credentials
All 6 staff accounts share the temporary audit password: **`R04Audit!97b42ec8d4fc`**
Login URL: `http://127.0.0.1:8090/ops/login`

| Role | Login | Scope / Notes |
|---|---|---|
| Waiter | `waiter@ramanam.demo` | Floor, guest approval, order confirmation, serving, turnover |
| Kitchen (Main) | `kitchen@ramanam.demo` | Scoped to **Beverages**, **Idli & Steaming**, **Main Kitchen** (NOT Dosa) |
| Kitchen (Dosa) | `kitchen-dosa@ramanam.demo` | Scoped to **Dosa** station ONLY |
| Cashier | `cashier@ramanam.demo` | Checkout, finalize, settle, receipts, historical unpaid |
| Manager | `manager@ramanam.demo` | Cancellations, waivers, unpaid exception closure, oversight |
| Owner | `owner@ramanam.demo` | Menu, stations, tables, areas, staff, tax config & audit |

## 2. Current Guest Admission Flow (Authoritative)
1. Guest scans/opens `/guest/table/<qr_identifier>`.
2. Guest submits initial order (creating a `PROVISIONAL` guest credential with a correlation ref and `PENDING` order).
3. Waiter physically verifies table and approves guest (`approve-guest`) + accepts order (`accept`).
4. Guest browser auto-promotes to `APPROVED` and receives live Realtime updates.
5. Old guest browser is denied after session close + table turnover (`CLEANING` -> `AVAILABLE`) or explicit revocation.

## 3. Disjoint Scenario Fixtures & Expected Totals

### S1 — Core Operations (`T1`, Fresh `AVAILABLE`)
- **URL:** `http://127.0.0.1:8090/guest/table/tbl_-U-3ydQOOtr8gPvA`
- **Suggested 2-station order:**
  - `Plain Dosa` (Dosa station): ₹130.00 (`13000` minor)
  - `Neer Mor / Butter Milk` (Beverages station): ₹60.00 (`6000` minor)
- **Expected Subtotal:** ₹190.00 (`19000` minor) + 5% GST (2.5% CGST + 2.5% SGST = ₹9.50) = **₹199.50** (`19950` minor).
- **Payment:** Use 1 simulated method (e.g. `CASH` or `UPI`).

### S2 — Management & Exceptions (Disjoint Tables `T2`, `T3`, `T4`, `T6`)
- **S2-C1 (`T2`, Manager Cancel/Waiver):** Active `OPEN` session with accepted `QUEUED` order: `Plain Dosa` (₹130) + `Neer Mor / Butter Milk` (₹60).
- **S2-C2 (`T3`, Historical Unpaid Settlement):** Session closed `UNPAID_EXCEPTION`, `T3` marked `AVAILABLE`. Finalized unpaid bill (`1x Neer Mor / Butter Milk`, total **₹63.00** / `6300` minor) sits in Cashier unpaid/historical bills.
- **S2-C3a (`T4`, Dosa Station Isolation):** Active `OPEN` session with `QUEUED` `Plain Dosa` task (visible ONLY to `kitchen-dosa@ramanam.demo`).
- **S2-C3b (`T6`, Beverages Station Isolation):** Active `OPEN` session with `QUEUED` `Neer Mor / Butter Milk` task (visible ONLY to `kitchen@ramanam.demo`).

### S3 — Experience (Read-Only / Independent)
- **Public Site:** `http://127.0.0.1:8090/`
- **Guest Menu (`T5`, Fresh `AVAILABLE`):** `http://127.0.0.1:8090/guest/table/tbl_CrD5wNwB7HDpfWQx`
- **Ops Workspaces:** `/ops/login`, `/ops/waiter`, `/ops/kitchen`, `/ops/cashier`, `/ops/owner`

### Table QR Reference
- `T1`: `tbl_-U-3ydQOOtr8gPvA` | `T2`: `tbl_VXs669btrZlQlZf7` | `T3`: `tbl_Px7XFwf2N_IuNbZe` | `T4`: `tbl_AZbvnPcAjsOw74-X`
- `T5`: `tbl_CrD5wNwB7HDpfWQx` | `T6`: `tbl_oPeth3RNkZ_aN9O-` | `T7`: `tbl_-6jel_TxpyV3egei` | `T8`: `tbl_sCN7F0umSQIoeROQ`
