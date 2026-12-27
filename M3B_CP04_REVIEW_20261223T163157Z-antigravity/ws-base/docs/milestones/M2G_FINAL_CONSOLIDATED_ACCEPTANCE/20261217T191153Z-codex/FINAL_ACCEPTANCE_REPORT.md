# M2G Final Consolidated Acceptance Report

## Verdict

**M2G VERIFIED AND FROZEN — READY FOR M2H PLANNING.**

This is Codex's consolidated final verification and closure under the owner's M2G-only authorization. It is not presented as a new independent-agent audit. The earlier independent findings and evidence remain preserved separately.

## Accepted source and scope

- Branch: `feat/m2f-exceptions-closure`
- Accepted application/test commit: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`
- Local annotated tag: `m2g-verified` (tag object `c54a7c52523b697f254ee0857cc6edc5626b8a10`), targeted to that exact commit
- Dataset: Ramanam — Authentic South Indian
- No application code changed after the accepted commit. No migration, dependency, fixture, or business-policy changes were introduced in the M2G correction series.
- No remote push, hosted CI, or M2H implementation occurred.

## Final-source verification evidence

| Gate | Result | Run and evidence |
|---|---|---|
| Full frozen M1 workflow | PASS; all documented stages and cleanup passed, including Node 24.24.0 Alpine, host regression, disposable DB, HTTP/HTTPS proxy/browser, M1A compatibility and realtime | `20261218T082251Z-c19dfcfb`, source SHA matches; [manifest](machine-evidence/m1-manifest.json), [log](verify-m1-final-5.log) |
| Concurrent M2G master | PASS; CP01–CP09, all six roles, 10 invariants, report contract, diagnostics, and cleanup | `20261218T083600Z-ae57ae37`; [reports](machine-evidence/), original run `docs/evidence/verification-runs/M2G_RAMANAM/20261218T083600Z-ae57ae37/` |
| M2G responsive | PASS; 24/24 role/viewport pairs, representative actions, no unexpected page/console/HTTP 5xx errors | `20261218T100224Z-dfcdad96`; [report](machine-evidence/responsive-qa-results.json), [screenshots](screenshots/) with copied-file checksums in [SHA256SUMS.json](screenshots/SHA256SUMS.json) |
| Standard integration, embedded in M1 | PASS; 56/56 API integration cases, plus harness safety and M1A checks | Included in the exact-source M1 run above |
| Alternate-order integration | PASS; all nine integration files in reverse order, 56/56 tests | `20261218T095829Z-770ad459`; [manifest](machine-evidence/alternate-order-manifest.json) |
| M2D browser lifecycle | PASS; browser and database totals reconciled, cleanup true | `20261218T095134Z-51cc592f`; [manifest](machine-evidence/m2d-manifest.json) |
| M2E settlement and receipts | PASS; one browser test, 7 viewport checks, exact payment and receipt proof, cleanup true | `20261218T095645Z-559b7afd`; [manifest](machine-evidence/m2e-manifest.json) |
| M2F exceptions, recovery, closure and privacy | PASS; 4/4 browser tests and database proof, cleanup true | `20261218T095220Z-15528263`; [manifest](machine-evidence/m2f-manifest.json) |
| M2G report/diagnostic contracts | PASS; 7/7 failure and positive controls | Preserved output in `report-diagnostics-cleanup-final.log`, 7/7 |
| M2G ownership and cleanup negative controls | PASS; protected-target, forged/missing proof, wrong-dataset, and cleanup failure checks | Exact-source master wrapper ran 3/3 ownership tests; [full M1 manifest](machine-evidence/m1-manifest.json) records owned cleanup |
| Protected-resource reconciliation | PASS; 89 protected tables match both historical hash methods; zero mismatches; seven prior annotated tags and 120 historical file hashes match | [resource reconciliation](resource-reconciliation.json), [historical checks](historical-file-checks-final.json) |

The corrected isolated Ramanam scenarios T1–T8 also passed with unique evidence and cleanup. Their run IDs and source provenance are recorded in [requirements coverage](REQUIREMENTS_COVERAGE.md). The exact-source master covers the combined eight-table concurrent flow.

## Financial result

The exact-source master observed 9 real visits across 10 scenario slots (T8 created no visit), 9 effective payments and receipts, and zero unsettled requests. Independently calculated and observed payable/paid totals both equal **256,726 paise (₹2,567.26)**, with **0 paise discrepancy**. See [financial reconciliation](FINANCIAL_RECONCILIATION.md) and the copied [machine ledger](machine-evidence/financial-ledger.json).

## Material failures retained

- Earlier full M1 attempts failed at measured auth/M2C/M1A setup budgets and one API readiness budget. These were corrected with bounded, measured test-only limits; the full committed workflow subsequently passed on the accepted SHA. All failed logs remain preserved.
- One M2G master run after the browser selector correction recorded a single proxy 504 at CP09. The next controlled run passed CP01–CP09, and the final accepted-SHA master also passed with no HTTP 5xx or unexpected browser errors. The original transient 504's root cause was not proven; it was not reproduced in those two subsequent runs.
- The original missing T6 card symptom's precise cause remains unproven. The confirmed stale PENDING-cache projection now has deterministic held-refetch coverage; exact-source CP03, T2/T6, responsive, and concurrent master checks passed.
- The first M2D attempt could not access the Docker engine under the default sandbox and stopped before provisioning. Its manifest records zero resources and successful cleanup. The same reviewed command passed on the authorized Docker execution context.
- A direct raw Vitest invocation without the verified ownership wrapper was rejected by the integration tests before database work (56 skipped; exit 1). The correct alternate-order ownership wrapper then passed all 56 tests. This confirms the guard, not a product failure.

## Resource and compatibility boundaries

All verification used unique run-owned databases on the isolated test Postgres service. M2D/E/F, M2G, M1 and alternate-order manifests report successful owned cleanup. The immediate final M1/M2G baseline already contained the preserved older M1A disposable database `dineflow_verify_m1a_20261216t151000z_f05real1`; it was left untouched and remains present, while all run-owned databases were removed. Protected database fingerprints, historical hashes, containers, images, volumes, networks, listeners and seven existing tags reconcile to the immediate baseline.

No M2F populated-upgrade rerun was needed: the accepted corrections do not touch migrations or schema, and the previously successful populated upgrade evidence remains applicable. The M2D, M2E and M2F browser workflows were rerun on the accepted source SHA because waiter/order/cache and response-header paths can affect those flows.

## Remaining boundary

A physical-phone QR/LAN rehearsal has not been performed. It remains a manual prerequisite before a live presentation, as directed by the M2G acceptance contract; software simulation is not represented as a phone test. The approved single-instance Socket.IO boundary and M4 disposition of the historical T4-A unpaid-departure record remain unchanged.
