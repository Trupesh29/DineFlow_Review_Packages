# 10 — Findings Closure Matrix

| Finding | Disposition | Evidence |
|---|---|---|
| **F01 (`A04`)** | **Closed** | `SessionsService.closeSession` rejects `OPEN`/`ACKNOWLEDGED` service requests on `UNPAID_EXCEPTION` (`7e8590a`); verified in `m2f.int.test.ts` (`F01 & F02`) including concurrent request/closure race. |
| **F02 (`A03`)** | **Closed** | `UNPAID_EXCEPTION` closure atomically creates `BillRevision` and sets `bill.status = 'UNPAID_EXCEPTION'` (`7e8590a`); `CashierBillingFeature.tsx` exposes `billing:settle_historical`-gated historical settlement (`cb804ca`, `f995924`); verified in `m2f.int.test.ts` and `verify:m2f:ramanam` (`T3` `₹136.50`). |
| **F03 (`V05`)** | **Closed** | `kitchenTaskVersion` returned and reconciled before feedback with stale-GET protection (`cb804ca`); verified deterministically with delayed stale GET injection in `m2f-exceptions-recovery-closure.spec.ts`. |
| **F04 (`V03`)** | **Closed** | `tableVersion` and `sessionVersion` returned by `closeSession` and reconciled immediately in `WaiterFloorPanel.tsx` with monotonic version guard (`7e8590a`, `cb804ca`); verified with delayed stale floor GET and immediate mark-clean without reload. |
| **F05 (`M1A`)** | **Closed** | Stage 7 provisions and verifies `dineflow_verify_m1a_<run>` before `test:int` (`4e64872`, `b51d657`); `harness-safety.test.mjs` 12/12 PASS (`04d31ee`), standalone `--stage 7` PASS (`20261216T122513Z-b1cd2d10`), `dineflow_m1a_spike.test_records` unchanged (`4|dd1659c6e1c963fc14dab07cece5d829`). |
