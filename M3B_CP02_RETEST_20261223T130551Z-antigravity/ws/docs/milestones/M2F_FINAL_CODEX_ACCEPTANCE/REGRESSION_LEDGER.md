# Regression Execution Ledger

All listed commands were executed with tracked source at `8dd3d9f237680d616bf07681e9dcc2dda494a7e2` and evidence HEAD `d67bb90e2873f83fab16e85ad02035431e10b286`, unless marked audit-only. The package logs are under `evidence/`; original manifests remain under `docs/evidence/verification-runs/`. No audit command changed tracked source.

## Required commands and additional M1 stages

| Command | Result / actual count | Run ID / evidence |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS; lockfile install completed | [pnpm-install-frozen.log](evidence/pnpm-install-frozen.log) |
| `pnpm typecheck` | PASS | [typecheck.log](evidence/typecheck.log) |
| `pnpm lint` | PASS | [lint.log](evidence/lint.log) |
| `pnpm build` | PASS; existing Operations bundle size warning remains | [build.log](evidence/build.log) |
| `pnpm test` | PASS, 36/36 (API 34, Guest 1, Operations 1) | [test.log](evidence/test.log) |
| `pnpm test:dev-config` | PASS, 7/7 | [test-dev-config.log](evidence/test-dev-config.log) |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS, 13/13 top-level, 0 skipped | [harness-safety.log](evidence/harness-safety.log) |
| `pnpm verify:m1 --stage 7` | PASS; real M1A unit/integration/realtime/restart persistence; cleanup PASS | `20261216T174412Z-dae6f62c`, [log](evidence/verify-m1-stage7.log) |
| `pnpm test:int` | FAIL, 45/46; M2D queued-delivery `staff.revoked` wait timed out at 5s | `20261216T174713Z-d042c949`, [log](evidence/test-int.log) |
| `node scripts/verification/run-int-tests-altorder.mjs` | FAIL in M2A test after M2F 5/5, M2E 5/5, M2D 4/4, M2C 5/5, M2B 6/6; M2A seed/idempotency test hit explicit 30s timeout | `20261216T175457Z-d3961eaf`, [log](evidence/alternate-order.log) |
| `node scripts/verification/verify-m2f-upgrade.mjs` | PASS; populated M2E→M2F upgrade | `20261216T180218Z-68a3059f`, [log](evidence/m2f-upgrade.log) |
| `pnpm verify:m2e:ramanam` | PASS; M2E browser and persisted financial scenario | `20261216T180520Z-23247482`; manifest linked above |
| `pnpm verify:m2f:ramanam` | PASS, 2/2 Playwright tests; financial assertions and cleanup PASS | `20261216T180902Z-66df75a4`; [log](evidence/verify-m2f-ramanam.log) |
| `pnpm verify:m1` | FAIL, exit 1 in Stage 3 after Node 24.24.0 Alpine Stage 2 passed; Stage 3 had 3 failing integration files, 27 passed, 18 skipped, 1 failed test | `20261216T181202Z-578b6045`, [log](evidence/verify-m1-full.log) |

Full M1 failures: M2A `beforeAll` 60s, M1C auth `beforeAll` 30s, M2E concurrency test 45s. The M1 manifest reports cleanup `ok:true` and its run-owned database is absent. The clean Alpine dependency install completed all 517 packages; the prior 516/517 stall did not recur, but the command is not green because Stage 3 failed.

## Additional correction-package commands required by preceding V2 scope

| Command | Result / actual count | Run ID / evidence |
|---|---|---|
| `node scripts/verification/verify-m2b-upgrade.mjs` | PASS; historical migration checksums and constraints | [m2b-upgrade.log](evidence/m2b-upgrade.log) |
| `pnpm verify:ramanam` | PASS; seed idempotence/browser | `20261216T190630Z-457a19b6`, [log](evidence/verify-ramanam.log) |
| `pnpm verify:m2c:ramanam` | PASS; 1 browser test, order/task/bill persisted totals | `20261216T190727Z-00bd7f1f`, [log](evidence/verify-m2c-ramanam.log) |
| `pnpm verify:m2:browser` | PASS, 4/4 browser tests | `20261216T191150Z-b613e8b6`, [log](evidence/verify-m2-browser.log) |
| `pnpm verify:m2d:ramanam` | FAIL before browser twice: HTTP stack did not ready at `127.0.0.1:8080`; cleanup PASS both times | `20261216T191623Z-22343134`, `20261216T192703Z-1b473249`; [first](evidence/verify-m2d-ramanam.log), [retry](evidence/verify-m2d-ramanam-retry.log) |
| `pnpm verify:r03:owner-responsive` | PASS, owner responsive run after state | `20261216T191837Z-4451912a`, [log](evidence/verify-r03-owner-responsive.log) |

## Staged M1 evidence

| Command | Result | Run ID / evidence |
|---|---|---|
| `pnpm verify:m1 --stage 4` | PASS; disposable migration, seed rejection, restart persistence, spoofed XFF, DB-unavailable readiness; cleanup PASS | `20261216T185854Z-4a839859`, [log](evidence/verify-m1-stage4.log) |
| `pnpm verify:m1 --stage 5` | First attempt failed at transient Foundation page navigation after auth/responsive passed; cleanup PASS | `20261216T190052Z-a5bc7f01`, [log](evidence/verify-m1-stage5-6.log) |
| `pnpm verify:m1 --stage 5` retry (covers Stages 5–6) | PASS; genuine two-client proxy isolation (client A 429, client B 200), HTTP auth/responsive and HTTPS TLS/cookie tests | `20261216T192157Z-feb6c4d6`, [log](evidence/verify-m1-stage5-6-retry.log) |

## Independent focused checks

| Check | Result | Evidence |
|---|---|---|
| F05 forged-context matrix | PASS; 20 negative variants reject, 3/3 positive tests pass, sequence observer confirms rollback attempt and INSERT+DELETE positive control | `20261216T172849Z-e02eb71f`, [JSON](evidence/f05-independent-ownership-probes-attempt5.json) |
| F05 actual connection mismatch | PASS; actual redirected DB rejected; no tests/writes on target | `20261216T173553Z-909d97e2`, [JSON](evidence/f05-actual-connection-mismatch.json) |
| F04 independent held-response browser probe | PASS; AVAILABLE and newer OCCUPIED cases, post-callback GET held, state/count/selection/banner assertions pass | `20261216T194353Z-7480b5dc`, [log](evidence/f04-held-close-independent-final.log), [manifest](evidence/f04-held-close-20261216T194353Z-7480b5dc/manifest.json) |
| Protected resource before/after inventory | PASS; DB table fingerprints and database lists, full volume/network inventories unchanged; container identities unchanged | [comparison](evidence/inventory-comparison-final.json) |

## Warnings and interpretation

- The M2D post-revocation delivery test is order-sensitive: it failed in standard order and passed in alternate order. Do not report the combined suite as green.
- The M2D browser runner fails twice before browser execution; its suppressed API log prevents attributing the startup cause.
- The M2A timeout in alternate order is in one 30-second test; the full suite separately exceeds the 60-second M2A `beforeAll`. The M2B timeout change did not fail here. Slow setup versus deadlock was not established.
- `pg@8` emitted its existing concurrent `client.query()` deprecation warning; the build retains the Operations bundle-size warning. Neither was broadened into an unrelated blocker.
- Hosted CI was not run.
