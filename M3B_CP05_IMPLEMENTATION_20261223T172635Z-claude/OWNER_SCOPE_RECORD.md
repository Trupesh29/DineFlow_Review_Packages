# Owner scope for CP05

Source: the owner's CP05 authorization of 2026-12-23. All six workstreams, D5-1 to D5-12, the eight MUST and both SHOULD items, the 55 checks, C5-ADD-01 and C5-ADD-02.

| Decision | What was done | Where to check |
|---|---|---|
| D5-1 first-order route | Always `410 CLAIM_REQUIRED`; no database, no replay, nothing stored | `apps/api/src/modules/orders/orders.controller.ts` |
| D5-2, D5-3 | `POST /guest/orders/initial/reconcile` kept until M3C; the guest page only checks an old first order, never sends it | `orderSubmission.ts`, `CartDrawer.tsx` |
| D5-4 staff recovery | Notice in the order inbox; eligibility and the 15-minute limit unchanged | `STAFF_RECOVERY_REPORT.md` |
| D5-5 preflight | Extended; run only against disposable databases | `PREFLIGHT_REPORT.md` |
| D5-6 fixture isolation | Restore and guard; fixed totals unchanged | `FIXTURE_ISOLATION_REPORT.md` |
| D5-7 G06 | Record added, both meanings separated, G03 untouched | `G06_SUPERSESSION_REPORT.md` |
| D5-8 | Verification, replacement and promotion routes untouched | C5-LEG-03, C5-PRIV-01 |
| D5-9 M3B gate | Registry, runner, planted faults | `M3B_GATE_REPORT.md` |
| D5-10 | All 57 checks run by the author | `VERIFICATION_MATRIX.csv` |
| D5-11 | Prepared and run by the author; independent rerun still required | C5-IND-01, C5-IND-02 |
| D5-12 m2e check | Price change must succeed and be stored before the bill is checked | `FIXTURE_ISOLATION_REPORT.md` |

**Not done, as ordered:** commit, staging, tag, push, deployment, real cutover, migration, dependency or lockfile change, redesign, M3C.

**Found, reported, not fixed:** order display numbers can collide (R04I-C-02, assigned to M3D). See `FINDINGS_AND_DEFERRED_GATES.md`.
