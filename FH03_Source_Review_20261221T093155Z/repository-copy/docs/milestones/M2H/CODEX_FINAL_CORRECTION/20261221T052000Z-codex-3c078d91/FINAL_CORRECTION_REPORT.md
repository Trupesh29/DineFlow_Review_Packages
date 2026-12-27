# DineFlow M2H bounded final correction: consolidated report

## Verdict

**M2 CONDITIONAL.** F-H02's requirements-coverage correction is implemented and targeted self-verified. F-H01's real proxied Kitchen HTTP 504 remains unexplained after the allowed diagnostic instrumentation, a controlled failure probe and three representative six-role T1 attempts. No evidence-supported reliability change was made. The supplied C04 stop rule therefore prevented the C06 corrected commit and mandatory full `pnpm verify:m2` run. M2 is not frozen; no `m2-verified` tag, push, deployment or M3 work occurred.

## Authority, baseline and scope

The work stayed in `F:\DineFlow` on `feat/m2f-exceptions-closure`. The reviewed candidate `b557f417e8d34db0f647b8cfeef67c7614dbb4d7` is an ancestor of the current docs-only HEAD `f20c5e96543d15d16e1b1f528cff6925ef415b45`. The eight verified annotated tags were recorded and remained unchanged. The tracked tree was clean at preflight; it now contains only the authorized bounded edits listed below. Pre-existing untracked owner work and all historical evidence were preserved. `source-provenance.json` records exact paths and SHA-256. No business application source, dependencies, migrations, policy, Ramanam seed or production Nginx configuration changed.

The focused changes are:

| Area | Files | Effect |
|---|---|---|
| F-H02 coverage | `docs/milestones/M2H/requirements-registry.json`; `scripts/verification/m2h/requirements-registry.mjs`; `scripts/verification/verify-m2.mjs`; new `scripts/verification/m2h/coverage-integrity.test.mjs` | Binds isolated T1–T8 to UX/verification requirements, records the populated upgrade as mixed evidence, checks every mandatory acceptance stage, rejects malformed stage results and keeps smoke/targeted non-eligible. |
| F-H01 diagnostics | `infrastructure/verification/nginx-http.conf.template`; `scripts/verification/m2g/verify-m2g-env.mjs`; `scripts/verification/m2g/verify-m2g-scenario.mjs`; new `scripts/verification/m2g/proxy-diagnostics.mjs` and test; `scripts/verification/m2g/actor-diagnostics.test.mjs`; `tests/e2e/m2g/actors/actor-harness.ts` | Captures sanitized, request-correlated Nginx access/error logs before owned cleanup and gives browser 5xx errors the same request ID. Proxy behavior and deadlines remain unchanged. |

These are **uncommitted** by design: C06 permits committing only after both material findings have evidence-supported corrections and targeted verification. No corrected commit SHA exists.

## Findings and measured verification

**F-H02:** The failing-before regression reproduced the original matrix defect against preserved parent `20261221T042529Z-8e58b14d` (exit 1). After the change, 5/5 focused coverage tests pass, including failed/missing/skipped/interrupted isolated gates, malformed evidence, complete positive coverage and controller exit consistency. The supported targeted profile `pnpm verify:m2 -- --profile targeted --domain verification_integrity` passed 35/35 controls, exit 0, run `20261221T052528Z-ff383a84`, with cleanup/resource reconciliation PASS and freeze eligibility false. Read-only re-evaluation of the preserved failed parent changes the matrix from 50 fresh/zero gaps to 47 fresh, one mixed, two failed, three blocking gaps and acceptance ineligible. The historical manifest and matrix were not edited. See `COVERAGE_EVIDENCE.md`.

**F-H01:** The earlier isolated T1 504 remains a confirmed failure. The verification Nginx configuration passed `nginx -t`. A disposable proxy probe proved that a 200 request appears in both backend and proxy records by request ID, while a controlled upstream 502 appears in proxy access/error records and never reaches the backend. The corrected probe exited 0 and cleaned up. Three bounded, otherwise unchanged T1 six-role load attempts all passed with run IDs `20261221T053212Z-8e10dd5b`, `20261221T053329Z-e53ba2e7` and `20261221T053415Z-692cb0a7`. Each owned database/container/process cleaned up. Their 42 Kitchen tasks GETs returned 30×200 and 12×304, with maximum upstream response 225 ms; no browser-path 5xx occurred. Fifteen early 502s were readiness probes before the API listener opened. A passing sample does not explain the historical 504. See `HTTP_504_DIAGNOSIS.md` and `t1-attempts-summary.json`.

`pnpm typecheck`, `pnpm lint`, JavaScript syntax checks and `git diff --check` passed. The final targeted test source passed 8/8 focused actor/proxy/coverage checks. The complete command, build, full integration, responsive, T2–T8 and fresh finance were not run on these uncommitted edits because the C04 stop condition was reached. `COMMAND_LEDGER.md` records commands, exits, durations and evidence.

## Data, evidence and resources

All new test databases were run-owned disposables seeded with Ramanam only. The final baseline comparison found zero differences in database lists, 89 protected table fingerprints, four protected database schema/index/constraint/sequence/ACL catalogs, 120 historical files, the original `Ramanam_Menu.pdf` SHA-256, Docker images/containers/networks/volumes, listening ports and eight verified tag objects/targets. The three PostgreSQL containers remained healthy with restart count zero. The previous independent 111-artifact evidence index still has 111/111 matching size and SHA-256; it was not rewritten. This correction index has 84 artifacts, all rechecked for path safety, size and SHA-256. `resource-reconciliation.json`, `prior-evidence-integrity.json`, the schema snapshots and the new `EVIDENCE_INDEX.json` support these statements. The earlier exceptional three-database cleanup was not repeated or treated as reusable authorization.

No fresh master financial ledger was created in this stopped correction cycle. The previous independent master ledger remains the accepted baseline within its verified scope: gross 301500, adjustments 57000, net 244500, CGST/SGST 6113 each, payable/paid 256726 paise, nine effective payments/receipts and zero discrepancy. A later complete corrected-candidate run must verify finance against its fresh disposable ledger. Recorded external payments and academic demonstration tax are not gateway processing or fiscal certification. The accepted `G05-REQ-11` M4 deferral and the physical-phone/LAN pre-presentation gate remain separate.

## AC01–AC14 disposition for this correction cycle

These dispositions concern the **uncommitted correction candidate**. Earlier M0–M2G independent acceptance evidence remains in its original scope and is not reopened by an unrun gate here.

| Gate | Status | Basis |
|---|---|---|
| AC01 requirements | PARTIAL | F-H02 mappings and controls pass; no complete corrected-candidate 52-row matrix exists. |
| AC02 unified harness | PARTIAL | Targeted profile/exit/cleanup pass; mandatory complete orchestration not run. |
| AC03 complete M1 | NOT VERIFIED | Previous M1 accepted; no fresh M1 on these edits. |
| AC04 API and persistence | NOT VERIFIED | Previous standard/reverse integration accepted; not rerun here. |
| AC05 security/privacy/realtime | NOT VERIFIED | Prior evidence preserved; no complete corrected-candidate gate. |
| AC06 concurrent master | NOT VERIFIED | Prior CP01–09/INV01–10 evidence preserved; no fresh master here. |
| AC07 independent finance | NOT VERIFIED | Prior ledger preserved; no fresh corrected-candidate ledger. |
| AC08 six-role readiness | PARTIAL | Three T1 passes; the earlier 504 remains open and isolated T2–T8 were not run. |
| AC09 responsive/accessibility baseline | NOT VERIFIED | Prior 24/24 evidence preserved; no fresh responsive run here. |
| AC10 evidence/provenance | PARTIAL | Prior 111 artifacts intact and new diagnostics indexed; no final acceptance manifest. |
| AC11 protected resources | PASS | Zero-diff data/schema/file/Docker/port/tag reconciliation and owned cleanup. |
| AC12 findings disposition | PARTIAL | F-H02 self-verified; F-H01 P1 open. |
| AC13 independent acceptance | NOT VERIFIED | Codex's changes need focused separate review and one complete committed acceptance after F-H01 correction. |
| AC14 owner freeze | NOT VERIFIED | Explicit owner authorization remains pending; no freeze/tag. |

## Bounded next action

Keep F-H01 open. Capture the next naturally recurring 504 with its generated request ID, Nginx upstream timing/error, matching API completion or absence and simultaneous container health. Identify and correct the demonstrated failure path without changing timeouts, bypassing the proxy or filtering 5xx. Then run the affected T1/Kitchen/realtime checks, review the combined F-H01/F-H02 diff, commit only the authorized changes and execute one complete committed default `pnpm verify:m2` with fresh T1–T8 and resource/financial reconciliation. A separate focused reviewer and the owner must decide acceptance and freeze later. This report stops before that work because the present evidence does not support a reliability fix.
