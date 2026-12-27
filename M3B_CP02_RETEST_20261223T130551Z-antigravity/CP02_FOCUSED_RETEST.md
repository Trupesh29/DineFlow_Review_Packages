# M3B CP02 Focused Independent Retest Report

**Verdict:** `M3B CP02 INDEPENDENT RETEST PASS — READY FOR SEPARATE OWNER COMMIT AUTHORIZATION`

*(Review only — **not committed**, **not pushed**, **CP03 not started**, prior packages preserved unchanged.)*

- **Base:** `Trupesh2` at `95f8ef713cd042d4f56b2e807b2616c0affb8657` (tree `9e0555cb39e72f9f8ff0a08884882c366b963e87`)
- **Prior Packages Verified:**
  - `M3B_CP02_CORRECTION_20261223T125128Z-claude`: **78 / 78** SHA-256 OK
  - `M3B_CP02_20261223T115635Z-claude`: **186 / 186** SHA-256 OK
  - `M3B_CP02_REVIEW_20261223T124047Z-antigravity`: **3 / 3** SHA-256 OK
- **Exact Delta Confirmed:** Tracked diff SHA-256 unchanged (`65297125d2cff4943057fc3c1de3d64ea54fae97b3c9d2b2156d5952362fe797`). **Exactly 1 file changed** since prior candidate: `apps/api/src/modules/restaurant/tests/qr-management.int.test.ts` (`b82239f6...` → `51376981f6ad16f597003ff503be557f58d3c20941bdc98fab4326966dc6c97f`). Other **15 / 15** candidate files byte-identical. Historical **1,118** untracked files intact (`6944461c...`).

## 1. Outbox Bookkeeping Columns Audit (8 Excluded Columns)
Inspected `apps/api/prisma/schema.prisma:602-619` (`EventOutbox`, 11 columns total) and all writes in `apps/api/src/modules/outbox/outbox.dispatcher.ts`:
- **Excluded (all 8 are delivery bookkeeping written exclusively by `OutboxDispatcherService`):** `status`, `attempts`, `next_attempt_at`, `lease_until`, `lease_owner`, `published_at`, `last_error`, `updated_at`.
- **Retained in hash:** `event_outbox.{id, event_id, created_at}`, **all** columns of `operational_events`, `audit_logs`, and all 12 domain tables (`restaurant_tables`, `dining_sessions`, `guest_credentials`, `guest_bootstraps`, `orders`, `order_items`, `kitchen_tasks`, `service_requests`, `bills`, `bill_items`, `payments`, `receipts`).

## 2. Fresh Independent Test Results
| Test | Result | Evidence |
|---|---|---|
| Original CP01 `qr-management.int.test.ts` | **8 failed / 8 passed (16)** | `evidence/int-original.log` (`INT_ORIG_EXIT=1`) |
| Deterministic `race-probe.int.test.ts` | **1 failed (1)** — reproduces old `event_outbox` hash flake (`1:8fcdb41f...` → `1:1892bf7e...`, zero domain mutation) | `evidence/race-probe.log` (`PROBE_EXIT=1`) |
| Fresh disposable DB repeats (`repeat.sh 3 1`) | **3 / 3 runs PASS (16/16 each)** | `evidence/runs/` (`REPEAT_EXIT=0`) |
| Full API integration suite (`int.sh`) | **13 / 13 files, 85 / 85 tests PASS** | `evidence/int-full.log` (`INT_FULL_EXIT=0`) |

## 3. Reused Valid & Not-Run Evidence
- **REUSED_VALID (other 15 candidate files byte-identical):** Operations component `41/41`, API unit `51/51`, QR Browser E2E `7/7`, CP01 spot E2E `3/3`, M2 T1 `PASS`, `qrcode.react@4.2.0` dependency gate.
- **NOT_RUN:** Physical phone QR scan, paper print, full M1/M2 gates. `RAM-UPG-F01` remains **OPEN** (`M3-G-REG-04` in M3G).
- **Owner Decisions Documented:** `GUEST_PUBLIC_ADDRESS_PERMANENT` default `false` (HTTPS non-local domain only); optional API rotation `reason` (UI requires reason, audit preserved); emoji clipping & tiny long area text deferred as P3.
