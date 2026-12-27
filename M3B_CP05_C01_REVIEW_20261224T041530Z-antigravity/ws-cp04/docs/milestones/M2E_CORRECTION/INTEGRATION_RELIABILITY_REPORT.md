# Integration Reliability Report

- **Investigated Codex Finding:** First direct `pnpm test:int` run had 6 transient failures including `F-B03` (`expect(r1.retried).toBe(1)` received `2`) and test timeouts under load.
- **Root Cause (`F-B03`):** `apps/api/src/modules/sessions/tests/m2b.int.test.ts` paused outbox polling (`setPollingPaused(true)`), then created 1 test `PENDING` row without clearing any prior `PENDING` outbox rows left by preceding tests in the shared run-owned DB.
- **Fix (`37b02fe`):** Marked prior `PENDING` outbox rows `SENT` inside `F-B03` after `setPollingPaused(true)` before inserting the test sentinel row, making `r1.retried === 1` deterministic.
- **Verification:** Executed two consecutive complete `pnpm test:int` runs against independent disposable PostgreSQL databases (`7/7` test files, `40/40` tests PASS on both consecutive runs).
