# Finding and acceptance matrix

| Finding or gate | Final scope result | Evidence |
| --- | --- | --- |
| RT-01 original staff/guest revocation | Closed, four original tests preserved | Final `pnpm test:int`, 56/56; `evidence/final-targeted.log` |
| Station assignment race | Closed for the verified single-process topology | Commit-to-callback reproduction `evidence/gap-reproduction.log`; final 10/10 targeted suite; final standard/alternate 56/56 |
| F01 unresolved requests and lock order | Closed | `m2f.int.test.ts` 5/5; real row-lock request-first and closure-first cases; closure-first requires exact 401 |
| F02 late exception insertion rollback | Closed | Full scoped before/after snapshots and live outbox controls in `m2f.int.test.ts`; final standard/alternate 56/56 |
| F03 waiter projection | Conditional deferral preserved | Genuine held-GET cancellation path in M2F browser suite; broader task-version and all-role projections deferred |
| F04 stale closure response | Closed within prior verified scope | Final M2F browser test 2/4, Family B/AVAILABLE assertion |
| F05 DB ownership guard | Closed within prior verified scope | Final harness safety 13/13 and M1 Stage 7 on owned disposable DB |
| A10 guest privacy | Closed within verified browser scope | Final M2F browser tests 3/4 and 4/4; live cache, stale 200, REST 401, history, reconnect, Family B |
| Populated upgrade and financial outcomes | Passed | Final upgrade and M2F manifests; T1 8400, T2 0, T3 13650, T6 8400 minor units |
| Frozen M1 compatibility | Passed | Final M1 manifest, all six documented stages (numbered 1, 2, 3, 4, 5/6, 7) |

No new unrelated acceptance blockers were introduced. The M2D serving-list intermittent first attempt is recorded in the final report and command ledger.
