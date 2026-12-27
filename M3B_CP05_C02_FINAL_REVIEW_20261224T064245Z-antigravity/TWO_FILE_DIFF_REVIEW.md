# M3B CP05-C02 — Exact Two-File Diff Review

1. **`apps/api/src/modules/restaurant/tests/m2a.int.test.ts`**
   - Exact change: `cfg.tables[0]!` → `cfg.tables.find((t) => t.tableNumber === 'T1')!` (+ `tableNumber: string` in response type).
   - No arbitrary first/free-table fallback, no assertion weakening (`44 → 44` expects), no unrelated reset, no product change.
   - Verified cleanly across `alone`, `claim-m2a` (`44` open visits on `CL1`..), `qr-m2a` (`10` open visits on `QR1`..), and `release-m2a` (`55` open visits on `RL1`..).

2. **`apps/api/src/modules/orders/tests/order-number.int.test.ts`**
   - Exact change: adds `alsoHold(v, count)` (`SELECT pg_advisory_xact_lock(0x0d1f_0001, hashtext(...))` + `expect(held.rowCount).toBe(count)`, `35 → 36` expects) holding `600` of `900` in the rollover test and `1,800` of `1,800` in the exhaustion test.
   - Real coverage trade-off: DB-insert refusals reduced from `2,700` to `300`. Acceptable because all `1,800` candidates are still tried, `503 ORDER_NUMBER_UNAVAILABLE` + empty ledger are preserved, `300` real DB-insert conflicts remain exercised, and the 5s timeout is untouched.
   - All `55` other files (including **all production code**) are **byte/LF-identical** to independently reviewed C01 (`0a858fc0b6904e2e8d9b4166b1b40a87c15973b34fb333dc5b01e7cf5e9738c5`).
