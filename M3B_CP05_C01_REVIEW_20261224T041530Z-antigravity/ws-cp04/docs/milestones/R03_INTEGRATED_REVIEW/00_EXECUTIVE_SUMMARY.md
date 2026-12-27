# R03 Integrated Product Health Check

## Final acceptance — 2026-12-14

**Verdict: R03 STABILIZATION COMPLETE — M0–M2D integrated product verified within the tested scope, normal local startup reproducible, confirmed material findings resolved, and remaining limitations documented. READY FOR OWNER ACCEPTANCE.**

- The accepted stabilization source is `df56bec5a9f49ccd086b772e6ed2e4e7fff35577`. The full `pnpm verify:m1` run passed on this commit, including Node 24.24.0 clean install, HTTPS and M1A realtime browser checks.
- A fresh PowerShell `pnpm dev:local` loaded ignored `.env`, connected to `dineflow_ramanam` with seven migrations, and served API, Guest, Operations and same-origin proxy readiness. Brave showed Guest API Ready and the Operations login page. The initial sandbox-only TCP timeout was resolved by using the already-authorized local Docker/database access path.
- Final host typecheck/lint/build/unit/config/safety gates passed; integration tests passed 36/36. M2 browser passed 4/4, M2D two-table lifecycle passed with exact independent bills and actual WebSocket frames, M2D-before-M2C fixture-order probe passed 9/9, and owner responsiveness passed at all seven required widths.
- R03-F001 and R03-F003 are closed. R03-F002's historical slow-run failure was not reproduced after bounded regression; three `pg@8` concurrent-query deprecation warnings remain documented as a non-blocking residual risk. No assertions or timeouts were weakened.
- Post-run read-only Ramanam counts remain zero for orders, sessions, service requests, operational events and outbox rows. All run-owned DBs/networks/processes were cleaned; historical evidence and the pre-existing `Ramanam_Menu.pdf` were preserved.

See [11_STABILIZATION_AND_FINAL_ACCEPTANCE.md](11_STABILIZATION_AND_FINAL_ACCEPTANCE.md) for the full acceptance record and linked manifests, logs and screenshots. Sections below are historical snapshots from before the final stabilization commit.

**Verdict: R03 REVIEW CONDITIONAL — Material review activities could not be completed, or significant requirements remain unverified.**

## Baseline

- Branch `main`, HEAD `a0d9a6f0ec710e3e5b2f0ef6d753a76e21c4a216` (M2D freeze evidence commit). Frozen tags are present: M1, M2B, M2C and M2D. M2D source is `df54fb3`; test isolation checkpoint is `ca21679`.
- Working tree before R03: pre-existing untracked `Ramanam_Menu.pdf`; no other changes. Node `v24.13.1`, pnpm `11.29.1`.
- Docker PostgreSQL dev/test and M1A containers were healthy. DineFlow API, guest, operations and proxy listeners were not running. No root `.env` exists.
- Read-only local DB inspection confirmed `dineflow_ramanam` is Ramanam, but contains 6 completed migrations while current source has 7; `dineflow_dev` has 5. No migration was applied to persistent data. This means the normal local website did not meet the current-source readiness gate.

## What was verified

- `pnpm test`: **27/27 unit/component tests passed** (25 API, 1 guest, 1 operations).
- `node scripts/verification/harness-safety.test.mjs`: first sandboxed attempt could not access Docker; rerun with authorized Docker access passed **11/11**, including live PostgreSQL forged-context rejection.
- `pnpm test:int`: one post-correction run on owned DB `dineflow_verify_int_20261214t114007z_6a3b541f` passed **36/36**. A preceding run on `...113238z...` timed out across files, had FK cleanup residue and an outbox retry count race; the failures are preserved in the final closure history. A clean subsequent run passed; load sensitivity remains a QA risk.
- `pnpm verify:m2:browser`: owned Ramanam run `20261214T120322Z-07cd97e2`, **3/3** browser scenarios passed: owner config mutation/persistence, waiter session + guest QR, QR order/verification/promotion/POS/rejection/withdrawal and independent guest browser isolation.
- `pnpm verify:m2d:ramanam`: owned Ramanam run `20261214T120404Z-cd36e675` exited **0**, 1/1 workflow passed. Persisted proof was 3 accepted orders, 4 ready/served tasks, 0 ready/unserved, 4 BillItems, 1 DRAFT Bill, CLOSING session, completed WATER, outstanding BILL, totals 71000 + 1775 + 1775 = **74550 paise**. Harness cleanup succeeded.
- Visible browser inspection during that disposable run confirmed the actual public root and sample QR route are still the M1B foundation shell. `/` says full landing is deferred to P2; sample QR explicitly says scan a real table QR. This is unfinished approved P2 scope, not a core defect. The verifier stopped its services before the authenticated page could be inspected in the same browser session.
- Source review confirms actual app routes are `/`, `/guest/table/:qrId`, `/ops/login`, `/ops/waiter`, `/ops/kitchen`, `/ops/cashier`, `/ops/owner`. Current role UI and API tests are not proof that every role was manually operated in this R03 run.

## Findings and next decision

One confirmed major local readiness finding and one reliability concern are recorded in [the findings register](07_CONSOLIDATED_FINDINGS_REGISTER.md) and [findings.json](findings.json). Owner menu/table/station browser tests and automated multi-role workflows passed in the isolated environment. The canonical service-to-kitchen-to-waiter BILL scenario and financial totals passed.

R03 is not complete because normal runtime startup against the persistent development site was not demonstrated, the DB migration gap was not corrected (intentionally, to preserve persistent data), and manual authenticated owner, cashier, kitchen, waiter negative/recovery, and multi-table workflows were not fully walked through in a visible browser. These are explicit evidence gaps, not assumed passes.

Recommendation: before M2E, establish an explicit local dev migration/start procedure; run a fresh disposable full cross-role walkthrough including cash settlement only if within M2E authorization (not part of this review); investigate the outbox retry timing failure under slow integration runs. R03 did not start corrections, R03 follow-on work or M2E.

Counts: **P1: 1, P2: 1, P3: 0, P4: 0, P5: 0**. No score or completion percentage is assigned.
