# 05 — Version & Table Turnover Verification (F04 / V03)

- **Contract & API:** `CloseSessionResponseDto` (`packages/contracts/src/exceptions/index.ts`) and `SessionsService.closeSession` return `sessionVersion` and `tableVersion`.
- **Frontend Cache:** `WaiterFloorPanel.closeSessionMutation.onSuccess` updates `t.version = Math.max(t.version, res.tableVersion)` alongside `operationalStatus: 'CLEANING'` and `activeSession: null`. `floorQuery` uses `refetchOnMount: 'always'` and rejects any `GET /staff/floor` table or session snapshot with a lower `version`.
- **Browser Proof:** `m2f-exceptions-recovery-closure.spec.ts` (Step 7) closes `T1`, asserts `T1 CLEANING` immediately, injects a delayed stale `GET /api/v1/staff/floor` response, verifies `T1 CLEANING` does not regress, and completes `Mark table clean` (`AVAILABLE`) immediately without page reload.
