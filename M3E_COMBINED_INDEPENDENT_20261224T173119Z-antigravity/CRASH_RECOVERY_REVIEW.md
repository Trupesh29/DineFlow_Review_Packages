# IR02 — Crash Recovery & Unresolved Submissions Review

## Assessment: ACCEPTED
- `keep()` in `posSubmission.ts` writes `localStorage` **before** IndexedDB `store.put` — failing safe toward blocking and checking rather than risking a duplicate send.
- `markSettled()` keeps the last 200 settled submission keys inside IndexedDB so a crash that rolls back `localStorage` cannot resurrect an already-settled draft or submission.
- `repairVisit()` reconciles `localStorage` to IndexedDB truth on mount.
- Unreadable draft/submission records block Confirm and require explicit staff acknowledgement (`acknowledgeSubmission` / `discardDraft`).
- **Verified:** `@lost` (tab closed before fetch sent and after commit before answer), `@refuse` (quota full, IDB denied, corrupted JSON), and `posCarts.test.ts` (24/24 unit tests) all **PASS**.
