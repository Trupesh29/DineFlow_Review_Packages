# Updated Findings Closure Matrix

| Finding | Disposition | Evidence |
|---|---|---|
| **F05 (`M1A`)** | **Closed** | `245ddbd`: exact `proof_hash` comparison (`timingSafeEqual`) + mandatory `DINEFLOW_RUN_ID` & `DINEFLOW_M1A_OWNED_DB`. `harness-safety.test.mjs` test 15 (`13/13 PASS`), `verify:m1 --stage 7` (`20261216T161543Z-b67b2679`), full `verify:m1` (`20261216T163627Z-46a94cfe`). |
| **F04 (`V03`)** | **Closed** | `8d00eac`: `WaiterFloorPanel.tsx` entity-consistent monotonic reconciliation. Two-workspace Playwright test (`20261216T163340Z-e69c98d4`, Test 2 PASS). |
| **F01 (`A04`)** | **Closed** | `m2f.int.test.ts` (`F01 & F02`): `OPEN`/`ACKNOWLEDGED WATER` rejection + persisted `Bill`/`AuditLog` non-mutation + concurrent `NAPKINS` race (`8e769c0`). |
| **F02 (`A03`/`A09`)** | **Closed** | `m2f.int.test.ts`: injected post-revision pre-close DB trigger failure rolls back revision/bill/session cleanly, then clean retry succeeds. |
| **F03 (`V05`)** | **Closed** | `m2f-exceptions-recovery-closure.spec.ts` (`8e769c0`): genuine in-flight `GET /staff/orders*` held across cancellation and released after reconciliation; `Cancel item` remains `1`. |
| **A10** | **Closed** | `m2f.int.test.ts`: revoked Socket.IO reconnect denied, `/guest/bill`, `/guest/orders`, `/guest/service-requests`, `/guest/session/promote` rejected, Family B isolated. |
| **Mobile (`390px` / `320px`)** | **Closed** | `m2f-exceptions-recovery-closure.spec.ts` (`320px` blocked kitchen `toBeDisabled()`, `390px` cashier recovery & waiter turnover). |
| **Regression Reliability** | **Closed** | `m2a.int.test.ts` (`60_000ms` double-seed `beforeAll`), `m2b.int.test.ts` (`30_000ms` multi-step test), sequential execution: `test:int` `46/46`, `altorder` `46/46`, `verify:m1` PASS. |
