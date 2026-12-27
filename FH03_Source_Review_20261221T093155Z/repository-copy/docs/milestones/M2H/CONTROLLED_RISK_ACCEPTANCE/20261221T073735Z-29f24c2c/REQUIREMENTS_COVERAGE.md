# Requirements and AC01–AC14 disposition

Machine evidence: `docs/evidence/verification-runs/M2/20261221T075432Z-d3872867/coverage-matrix.json` and `manifest.json`. The parent acceptance matrix has 52 rows: `VERIFIED_FRESH=0`, `VERIFIED_MIXED=0`, `VERIFIED_REUSED=0`, `PARTIAL=1`, `FAILED=49`, `DEFERRED_APPROVED=1`, `MANUAL_PENDING=1`; `mandatoryBlockingGapsCount=59`, `acceptanceEligible=false`. The 49 failed rows primarily represent the failed mandatory M1 gate and unexecuted downstream stages, not 49 separate observed business failures. The targeted verification-integrity run `20261221T074740Z-e3b6d14a` passed 36/36 controls but correctly remained `acceptanceEligible=false` by profile.

| Gate | Actual disposition | Evidence or limit |
|---|---|---|
| AC01 requirements | FAIL for acceptance | F-H02 negative controls pass; final 52-row matrix has 59 blocking gaps after M1 failure. |
| AC02 unified harness | PARTIAL | Correct nonzero exit, failed stage, manifest and cleanup propagation; complete sequence stopped at M1. |
| AC03 complete M1 | FAIL | M1 first four stages PASS; HTTP/HTTPS browser stage FAIL on foundation timeout; M1A not reached. |
| AC04 API/persistence | PARTIAL | Standard integration 56/56, disposable migration/seed/restart PASS; alternate order and later API gates not reached. |
| AC05 security/privacy/realtime | PARTIAL | M1 auth browser and proxy/IP controls PASS; later M2 security and realtime stages not reached. |
| AC06 concurrent master | NOT RUN | No fresh CP01–CP09/INV01–INV10 master child. |
| AC07 independent finance | NOT RUN | No fresh master ledger; historic totals cannot establish this candidate. |
| AC08 six-role readiness | NOT VERIFIED | Later six-role/isolated stages not reached; F-H01 remains open under the narrow owner exception. |
| AC09 responsive/accessibility | PARTIAL | M1 responsive browser case PASS; M2G 24-width matrix not reached. |
| AC10 evidence/provenance | PARTIAL | Exact commit, logs, failure manifests and indexed prior evidence retained; no complete passing acceptance evidence. |
| AC11 protected resources | PASS | Parent reconciliation PASS and separate zero-diff data/schema/file/tag/port/image/PDF check. |
| AC12 findings | PARTIAL | F-H02 focused correction verified; F-H01 P1 open; new M1 timeout is an acceptance blocker of unknown cause. |
| AC13 separate independent acceptance | PENDING | Correction agent's review and this failed run cannot satisfy it. |
| AC14 explicit owner freeze | PENDING | No freeze or verified tag authorized or created. |

The approved nonmandatory dispositions remain `G05-REQ-11` M4 policy deferral and `M2-UX-02` physical phone/LAN gate. No new deferral or reuse permission was introduced.
