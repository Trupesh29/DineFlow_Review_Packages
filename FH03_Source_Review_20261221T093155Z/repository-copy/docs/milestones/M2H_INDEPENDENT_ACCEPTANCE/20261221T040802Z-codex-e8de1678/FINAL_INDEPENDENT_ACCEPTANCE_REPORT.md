# M2H final independent acceptance report

## Verdict

**M2 CONDITIONAL.** The accepted-for-review candidate is not eligible for an M2 freeze. The committed default acceptance command exited 1 on both independent invocations. The permitted environmental recovery run passed the foundation, integration, concurrent master, responsive, and affected browser stages, then failed the mandatory isolated-scenario gate on a browser-visible Kitchen HTTP 504. The machine requirement matrix also claimed all 50 mandatory rows were freshly verified despite that failed gate. These are F-H01 and F-H02 in `FINDINGS_MATRIX.md`. AC14 owner authorization is pending; no freeze or `m2-verified` tag was made.

## Baseline and method

- Repository: `F:\DineFlow`, branch `feat/m2f-exceptions-closure`. Accepted-for-review application/test/harness commit: `b557f417e8d34db0f647b8cfeef67c7614dbb4d7`. Tested HEAD: `f20c5e96543d15d16e1b1f528cff6925ef415b45`, a descendant adding only 36 paths under `docs/milestones/M2H/`. M2G frozen baseline: `6a4a8da890d3a818154bc6830bd54cfe97249bd4`. The tracked working tree was clean; pre-existing untracked files were recorded, not removed. Source paths and hashes are in `source-provenance.json`.
- Read the approved M2H reports, registry, correction commits, harness and relevant source/tests. Validated 24/24 committed machine-index artifacts against safe relative paths, byte counts and SHA-256. Checked 52 registry rows, 50 mandatory, against source and test paths. These checks validate evidence provenance; they do not convert implementation claims into independent PASS results.
- Preflight checked host Node 24.13.1, pnpm 11.29.1, Docker 29.10.2, browser shell revision 1259, disk space, containers, databases, processes, tags and historical artifacts. Complete M1 subsequently used Node 24.24.0 Alpine. Only Ramanam was seeded in run-owned disposable databases; protected persistent databases were not used as test targets.
- One full committed `pnpm verify:m2` command and one allowed environmental recovery run were executed without modifying the command or source. Small read-only/owned diagnostics followed the material failure. `COMMAND_LEDGER.md` records commands, exits and evidence. `STAGE_TIMINGS.md` records measured recovery stages.

## Independent execution

| Command / run | Result | Meaning |
|---|---|---|
| `pnpm verify:m2`, `20261221T040944Z-45b516c0` | Exit 1, 669 seconds | M1 Stage 5 browser navigation saw `ERR_CONNECTION_REFUSED` while Docker Desktop restarted PostgreSQL containers. The first failure remains preserved. |
| Owner-approved cleanup of three exact first-run disposable databases | Completed | Baseline absence, connected database names, resident run markers and zero active sessions were checked. The crashed harness lost its random ownership secret; its cryptographic proof could **not** be revalidated. This exceptional action was explicitly authorized and is recorded in `exceptional-cleanup.json`. |
| Recovery `pnpm verify:m2`, `20261221T042529Z-8e58b14d` | Exit 1, 1,082 seconds | All stages below passed or had validated reuse except isolated scenarios. T1 saw one HTTP 504; T2–T8 did not execute. Parent status and exit correctly remained FAIL. |

The recovery run passed preflight and 7/7 development-configuration controls plus 17/17 harness/M2G/M2H controls, including EI01–EI12. M1 child `20261221T042536Z-1b5ad52b` passed frozen Node 24.24.0 install, typecheck, lint, build, unit tests, 56/56 integration tests, disposable migration/seed, direct and genuinely proxied IP isolation (client A 429, client B 200), HTTP browser 3/3, HTTPS auth/cookie browser 1/1, and M1A PostgreSQL 3/3 plus realtime browser 1/1 with restart persistence. Its owned resources cleaned successfully. This is fresh evidence, not an inherited M1 claim.

Reverse-order integration child `20261221T043708Z-4d4ec3b8` passed 56/56. Concurrent master `20261221T043902Z-9fa27860` passed CP01–CP09 and INV01–INV10, with no unexpected browser/page errors or HTTP 5xx. Responsive child `20261221T044047Z-385d8a55` passed 24/24 role/viewport pairs and its diagnostic listeners. M2D `20261221T044109Z-11bfc01a`, M2E `20261221T044139Z-6ed020a7`, and M2F `20261221T044216Z-60cba02b` browser runs passed; the M2F child covered its four exception/privacy cases. The populated-database upgrade was **reused**, not freshly executed: `reuse-validation.json` confirms its `20261217T153140Z-fe12082c` manifest is byte-identical to the committed M2G acceptance snapshot, cleanup passed, and affected migration/schema/upgrade-runner source is unchanged.

Isolated child `20261221T044301Z-0ac6f4d0` completed T1 business assertions and wrote a settled ₹441.00 cash scenario record. Its Playwright zero-5xx assertion at `tests/e2e/m2g/m2g-scenarios.spec.ts:52` nevertheless received `HTTP 504 GET /api/v1/kitchen/stations/:stationId/tasks` through the verification Nginx proxy. Child status, stage status and parent command status are FAIL. The remaining isolated scenarios were not executed. The earlier Docker restart did not recur during this failure. `HTTP_504_DIAGNOSIS.md` separates observed API/proxy evidence from unproven causal hypotheses.

## Requirements, finance and product checks

The independent 52-row disposition in `REQUIREMENTS_COVERAGE.md` and `requirements-independent.json` is 46 `VERIFIED_FRESH`, 2 `VERIFIED_MIXED`, 2 `PARTIAL`, 1 `DEFERRED_APPROVED`, and 1 `MANUAL_PENDING`. The two mixed rows incorporate validated earlier Owner browser or populated-upgrade evidence. The partial mandatory rows are `M2-UX-01` (isolated browser 504) and `M2-VER-01` (failed complete acceptance and inaccurate machine coverage). `G05-REQ-11` remains the accepted M4 policy deferral. `M2-UX-02` remains the physical-phone/LAN pre-presentation gate and was not performed. The committed `coverage-matrix.json` reports 50 `VERIFIED_FRESH` and zero mandatory gaps because no requirement binds `m2g_isolated_scenarios`; this is not a valid all-gates-pass conclusion, even though the controller exit fails closed.

The fresh concurrent master captured raw disposable-DB ledger observations before cleanup. `reconcile-finance.mjs` independently used frozen fixture quantities, integer-paise prices and approved half-up tax rules, without importing the production billing helper or trusting an earlier PASS flag. `independent-financial-check.json` has zero errors: gross 301,500 paise, adjustments 57,000, net 244,500, CGST 6,113, SGST 6,113, payable and effective paid 256,726; nine effective payments and receipts; zero discrepancy. Cash is five payments / 110,250 paise (tender 125,000, change 14,750); UPI is two / 58,276; card is two / 88,200. T6-B taxes independently round 337.5 to 338 paise each. T4-A/T4-B and T6-A/T6-B have distinct visit IDs and no financial reuse. One historical OPEN `UNPAID_DEPARTURE` exception remains under the accepted M4 deferral, but its bill was settled by the Manager. See `FINANCIAL_RECONCILIATION.md`. These are demonstration payment records and academic-demo taxes, not payment-gateway or fiscal certification.

The 13 supplied screenshots were reviewed against their manifests and corroborated with fresh master/responsive captures and DB assertions. CP02 showed seven occupied tables, CP04 queued/preparing/blocked Kitchen work, CP07 ₹2,147.26 collected with ₹420 outstanding, CP08 ₹2,567.26 collected and zero outstanding, and CP09 eight available tables. Screenshot appearance alone was not used as backend proof. The apparent blocked-task “Mark ready” action is disabled in `KitchenWorkspace.tsx:219` and denied by the API guard; Cashier tabs were operated in the fresh responsive checks. Waiter Requests opened by keyboard at 320px. All 17 Guest categories could be focused and selected at 320/390px; at 390px the last focused category was partly outside the scroll strip until explicit horizontal scrolling, a nonblocking P3 visibility refinement. `targeted-mobile-reachability-20261221T044856Z-dd0f0657.json` preserves the exact geometry and successful activation. This is a responsive baseline, not a full accessibility or physical-device certification.

## Correction review (eight requested categories)

| Correction | Independent disposition |
|---|---|
| `2dad13a`, `ece48f5`: HTTP readiness and Prisma transactions | `verify-m1.mjs` bounds readiness and detects early child exit; `prisma.service.ts` sets maxWait 10s / timeout 15s. Fresh M1 and both integration orders passed. These deadlines do not prove contention is solved in every load pattern. Transaction/rollback assertions remain in the passing suites; no partial finance mutation appeared in the master ledger. |
| `883b446`–`37b0ab0`: Argon2id and test deadlines | Auth and frontend test deadlines are explicit and bounded; the Argon2 security work factor was not reduced. Fresh frozen M1 and integration runs passed. |
| `603280d`: cart submission wait | Harness waits for the order dialog to close after submission. Fresh master and isolated T1 server-side order/settlement evidence support actual submission, rather than a transient button-label change alone. Dialog closure remains an interaction signal, not a substitute for the server assertions. |
| `220f806`: outbox clock domain | `OutboxService.enqueueInTx` omits explicit `nextAttemptAt`, allowing PostgreSQL's default in the same DB clock domain as eligibility `NOW()`. The event and outbox row are created in the passed transaction client. Fresh realtime/integration/master gates passed; retry timing remains a bounded operational risk, not a proven new acceptance failure. |
| `ac96c93`: intentional horizontal strips | Responsive test excludes buttons inside an `overflow-x: auto/scroll` ancestor from its clipped-button heuristic but still asserts document width and diagnostic cleanliness. Targeted keyboard/scroll actions proved Waiter Requests and Guest categories reachable. The 390px focus-visibility refinement is recorded separately. |
| `7ca9381`: verification proxy and Node keepalive | Verification Nginx has upstream keepalive 32, 30s idle, and 5s connect timeout; API keepalive/header timeouts are 65s/66s. Fresh HTTP/HTTPS/M1 and role browser checks passed, but the recurring isolated 504 means this correction is **not accepted as a complete reliability fix**. Production and verification proxy configurations are distinct. |
| `ff58f84`: test fixture order dependence | The menu availability restoration and selection of an available simple item remain bounded test fixes. Fresh 56/56 standard and 56/56 reverse-order integration passed, with negative authorization assertions retained. |
| `b557f41`: Waiter pending inbox key | Sidebar and inbox use the same `['staff','orders','PENDING']` key and compatible staff-order query shape. Fresh concurrent master and M2F privacy/browser checks passed. The earlier intermittent T6 missing-card root cause was not established; isolated T6 was not reached in this failed command. |

## Resource integrity and acceptance gates

At final reconciliation, all newly owned databases, processes, containers and networks from the successful cleanup paths were gone. The three first-run orphan databases were removed only by the owner-approved exceptional procedure. The protected database list and 89 table content fingerprints, four protected database catalogs (including schema objects, indexes, constraints, sequences and ACLs), 120 historical files, original `Ramanam_Menu.pdf` SHA-256, Docker image inventory and all eight verified annotated tag objects/targets matched preflight. Older pre-existing disposable databases and historical evidence were preserved. See `resource-reconciliation.json`, `schema-reconciliation.json` and `supplemental-reconciliation.json`. No tracked source, test, harness, migration, dependency, policy, commit or tag was changed. Row hashes plus catalog snapshots cover the documented databases; they do not certify external infrastructure state.

| Gate | Disposition | Basis |
|---|---|
| AC01 requirements | PARTIAL | 48 mandatory rows fresh/mixed, 2 partial; accepted M4 and manual-phone exceptions separate. |
| AC02 unified harness | PARTIAL | Controls/exit/cleanup pass, but coverage matrix omits failed isolated gate. |
| AC03 complete M1 | PASS | Fresh M1 child with Node 24.24.0, HTTP/HTTPS, M1A and cleanup. |
| AC04 API and persistence | PASS | Fresh 56/56 standard and 56/56 reverse-order integration, migrations and rollback coverage. |
| AC05 security, privacy, realtime | PASS within single-instance scope | Fresh integration, master and M2D/E/F browser assertions. |
| AC06 concurrent master | PASS | CP01–CP09 and INV01–INV10 fresh. |
| AC07 independent finance | PASS | Independent integer-paise comparison to fresh DB ledger, zero discrepancy. |
| AC08 six-role readiness | PARTIAL | Master passed, but isolated T1 browser 504 and T2–T8 not run. |
| AC09 responsive/accessibility baseline | PASS within tested scope | 24/24 fresh viewport pairs and targeted keyboard controls; P3 focus visibility noted. |
| AC10 evidence/provenance | PARTIAL | Checksums, lineage and validated upgrade reuse pass; matrix disposition is misleading. |
| AC11 protected resources | PASS | Final zero-diff resource, data, schema, file and tag reconciliation. |
| AC12 findings disposition | PARTIAL | F-H01/F-H02 remain material; P3 refinement is nonblocking. |
| AC13 independent acceptance | FAIL | Complete committed command exited 1 after permitted recovery. |
| AC14 owner freeze | NOT VERIFIED | No owner freeze authorization or M2 tag was sought/applied. |

## Bounded correction and retest

1. Preserve Nginx error/access logs with upstream address, status, timing and request correlation in the disposable runner. Reproduce the Kitchen GET 504 under the same role-polling load, identify the connection or read-path failure, and correct that identified cause without weakening the zero-5xx assertion or security checks. The present evidence does not establish the root cause.
2. Bind the mandatory isolated T1–T8 stage to the affected requirements, or add an explicit all-mandatory coverage gate. Add a negative control in which an isolated child fails and the machine matrix cannot report all mandatory rows verified. Retain the existing nonzero top-level failure behavior.
3. After authorized corrections, run the complete committed acceptance command once on the corrected candidate. Require T1–T8, truthful coverage, owned cleanup, financial checks and protected-resource reconciliation to pass. Keep the first failures and this independent record immutable. Physical-phone/LAN rehearsal remains a separate pre-presentation task; owner freeze remains a later decision.

This report records only the demonstrated M2H acceptance gap and the bounded evidence needed to close it. No implementation work, tag, commit, push, deployment or M3 work was performed.
