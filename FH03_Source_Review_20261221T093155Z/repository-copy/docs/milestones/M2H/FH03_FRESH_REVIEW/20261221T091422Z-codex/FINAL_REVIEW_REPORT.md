# M2H F-H03 fresh source and evidence review

**Disposition: BLOCKED.** The M1 foundation browser timeout remains unexplained. This review found no demonstrated defect to correct. M2 is **FAIL/INCOMPLETE**, and this report is not a new acceptance attempt or a security assessment.

## Provenance and scope

- Reviewed `feat/m2f-exceptions-closure` at `73fb5ae4eab298fcf8003907d5d6981824b76068`, tree `c6381baafd99e0b6d7fa6a1fb8804ae37ee4470b`, parent `f20c5e96543d15d16e1b1f528cff6925ef415b45`. Tracked worktree remained clean. Existing untracked owner evidence was preserved; this directory is the only new evidence.
- Historical parent acceptance `20261221T075432Z-d3872867` exited 1. Child M1 `20261221T075517Z-5f739dd7` passed stages 1–4 and failed stage 5. Its `foundation.spec.ts:3` test reached the 60,000 ms whole-test deadline; the other two Playwright cases passed. Later M2 stages and fresh independent finance did not run. The failure directory contains a rendered Operations login snapshot and no action trace. The last completed await and pending await are unknown.
- Earlier passing M1 child `20261221T042536Z-1b5ad52b` used parent commit `f20c5e9`, while the failed child used `73fb5ae`. Its 89,176 ms *stage* duration and the failed stage's 168,664 ms include setup and other cases; neither measures the foundation action.
- The three previous indexes validate **56/56, 13/13 and 9/9** artifacts by bytes and SHA-256 (`audit-result.json`). This validates provenance within those indexes, not the claims or acceptance verdicts inside them.

## Source-first F-H03 map

| Area | Observed source and implication |
|---|---|
| Test and deadline | `tests/e2e/foundation.spec.ts:3–29` has six page navigations/reloads and visibility/URL assertions under one `test.setTimeout(60_000)`. Individual readiness/login assertions have 10,000 ms limits where specified. `playwright.config.ts` defaults to 30,000 ms, overridden by the test. No action-level timing is retained. |
| Guest initialization | `apps/guest/src/app/App.tsx` routes `/` and `/guest/table/:qrId`. `GuestShellLayout.tsx` performs a readiness query with `retry: false`; the test expects `Connected to API (DB: up)`. The failing page snapshot is later in Operations, but does not prove which Guest awaits finished or their timings. |
| Operations initialization | `apps/operations/src/app/App.tsx` redirects `/ops/` after `useAuth()` loads. `AuthContext.tsx` queries `auth/me` with `retry: false`; `LoginPage.tsx` renders the heading once loading ends. The snapshot proves the heading rendered at capture time, not which `page.goto`, `toHaveURL`, heading assertion, or reload was pending. |
| Fixture, proxy and workers | `scripts/verification/verify-m1.mjs:376–509` provisions one owned stage-5 database, migrates/seeds Ramanam, starts API, Nginx and two Vite previews, checks HTTP readiness, performs a proxied rate-isolation control, and launches three Playwright files with `--workers=1`. `foundation.spec.ts` uses direct preview ports 5175 and 5174; it does not navigate through Nginx port 8080. Stage 5 also includes HTTPS checks after the first Playwright command. |
| Artifact and cleanup path | The launcher sends Playwright output to its run-owned `playwright-artifacts` directory, but does not request trace or action timing. Its `finally` stops owned processes; outer cleanup records a manifest and fails on stage error. The historical M1 manifest reports cleanup `ok=true`. |
| Candidate comparison | `git diff f20c5e9..73fb5ae` shows no change to `foundation.spec.ts`, `playwright.config.ts`, `verify-m1.mjs`, or Guest/Operations source. The sole selected path changed is `infrastructure/verification/nginx-http.conf.template`, adding logging/request IDs for the proxied API path. This diff does not establish the direct-preview timeout's cause. Exact current source hashes are in `source-provenance.json`. |

## Action timeline and hypotheses

| Time / event | Observation | Limit |
|---|---|---|
| 2026-12-21 08:39:25.682 UTC | Historical stage 5 launched the three-case Playwright command. | Test-specific start is not logged. |
| Historical case execution | Auth case passed in 14.2 s; foundation timed out at 60 s; responsive case passed in 5.5 s. | The result log does not expose the foundation step that stalled. |
| 2026-12-21 08:41:32.122 UTC | Playwright command failed. Snapshot shows Operations login. | Rendered state is not an action trace. |
| This review | Zero new browser or database-mutating diagnostic attempts. | No reproduction or targeted regression result. |

| Hypothesis | Evidence | Decision |
|---|---|---|
| A navigation waited for page load or an assertion consumed the test budget | Multiple awaited actions share 60 s; no retained timeline. | Unresolved; do not change navigation or timeout speculatively. |
| Operations auth/readiness delayed redirect or reload | Login appeared at capture time; `auth/me` is a live query. | Unresolved; no delayed request/timing evidence. |
| Host contention or service interruption | Prior passing and failing stages differ in total duration. | Unresolved; duration is not per-action telemetry. |
| F-H01 proxied 504 recurred | Executed historical logs reported no unexpected browser-path 5xx; foundation uses direct preview ports. | No demonstrated link. F-H01 stays open. |

## Findings and checks

| Item | Status | Evidence / remaining work |
|---|---|---|
| F-H03 cause and correction | **PARTIAL** | Timeout confirmed; pending action and cause unknown. No patch or before/after regression. |
| Original scoped browser diagnostic | **RESTRICTED** | The original case includes an unauthenticated redirect check. Two earlier reviewers documented an execution restriction, and the continuation brief requires respecting it. README documents stage 5, which also performs security checks; no independently scoped, owned functional launcher is documented. No substitute route or modified assertion was used. |
| F-H01 | **PARTIAL** | P1 OPEN under the narrow owner residual-risk exception. Historical 504 remains unexplained; any new unexpected browser-path 5xx would fail acceptance. |
| F-H02 | **PASS within focused historical scope** | Previously committed coverage correction and 36/36 focused controls; final full-run verification is still pending. |
| Latest full M2 acceptance | **FAIL** | Historical parent exit 1; mandatory later stages and fresh finance NOT RUN. |
| Current source patch / targeted regression | **NOT RUN** | No cause-specific change justified. No code or test file changed. |
| Protected-resource and indexed-file audit | **PASS within recorded scope** | 78 indexed artifacts match; 89 protected table fingerprints, 120 historical files, eight tags, DB/container/volume/network/port/image inventories and the Ramanam PDF hash match the prior acceptance snapshot. Four protected schema catalog hashes match. Three PostgreSQL containers are healthy with restart count 0. `audit-result.json`, `schema-comparison.json`, `schema-before.json`, `supplemental-result.json`. |
| AC13 / AC14 | **NOT RUN** | Independent final acceptance and owner freeze remain pending. No commit, tag, push, deployment or M3. |

The read-only audit encountered sandbox denial on its first Docker call, then completed with approved read-only access. It made no protected writes. Disk free space at review: C 52.61 GiB, D 57.66 GiB, F 54.83 GiB, above the 8/5/10 GiB minima. The resource comparison is against the prior acceptance snapshot, not a fresh before/after mutating run. Table fingerprints do not prove external infrastructure state; the separate four catalog comparison covers the documented protected schema metadata.

## Command ledger

| Command or operation | Exit | Result |
|---|---:|---|
| Read attachment, repository policy/blueprint, M2H reports/indexes, source, manifests, logs and Git history/diff/status | 0 | Source and prior evidence mapped; historical originals unchanged. |
| `git show -s --format='%H %T %P' HEAD`; selected-path `git diff f20c5e9 HEAD`; `git diff --check` | 0 | Candidate provenance confirmed; selected diff only verification Nginx template; tracked clean. |
| `node docs/milestones/M2H/FH03_FRESH_REVIEW/20261221T091422Z-codex/audit.mjs` (sandbox) | 1 | Docker API permission denied before resource capture. |
| Same read-only audit with approved Docker access | 0 | 78/78 index matches; no protected-resource difference. |
| `node .../capture-schema.mjs before` with approved Docker access | 0 | Four live catalog hashes captured and matched prior `schema-after.json`. |
| `node --version`; `pnpm --version`; `.NET DriveInfo` | 0 | Node 24.13.1, pnpm 11.29.1; C/D/F storage above policy minima. Initial CIM disk query was denied; DriveInfo succeeded. |
| `docker inspect` for the three PostgreSQL containers (read-only approved access) | 0 | Running, healthy, restart count 0. |
| `node .../supplemental.mjs` with approved Docker access | 0 | Three Docker images and Ramanam PDF hash match the prior snapshot; tracked source remains clean. |
| `pnpm verify:m1`, `pnpm verify:m2`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, `pnpm test:int`, Playwright E2E in this review | NOT RUN | No code/structural change and browser diagnostic remains restricted. Historical run statuses are not fresh results. |

## Next decision

A qualified reviewer who can perform the original restricted browser path must capture the **unmodified foundation case** under an owned isolated Ramanam fixture with the 60 s deadline and mandatory assertions intact, retaining a failure trace, per-action timing, relevant request/server timing, and fail-closed resource reconciliation. The existing stage-5 launcher includes additional security controls, so the reviewer must choose an expressly permitted scoped workflow; do not repurpose `pnpm test:e2e` without its required owned services/fixture. Provide the trace and logs for source review. If a cause is demonstrated, make the smallest supported correction and run applicable targeted regression plus the mandatory verification required after code changes. A separate owner authorization is then needed for a new exact-commit complete M2 acceptance attempt. No current evidence supports M2 technical acceptance or freeze.
