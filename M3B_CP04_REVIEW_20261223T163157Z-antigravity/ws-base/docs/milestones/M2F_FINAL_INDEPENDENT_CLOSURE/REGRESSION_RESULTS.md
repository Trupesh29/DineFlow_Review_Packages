# Regression Results

## Fresh current-tree runs

| Command | Result | Evidence |
|---|---|---|
| `pnpm typecheck` | PASS | [`typecheck.log`](evidence/typecheck.log) |
| `pnpm lint` | PASS | [`lint.log`](evidence/lint.log) |
| `pnpm build` | PASS; existing Vite large-chunk advisory remains | [`build.log`](evidence/build.log) |
| `pnpm test` | PASS, 36/36 | [`test.log`](evidence/test.log) |
| `pnpm test:dev-config` | PASS, 7/7 | [`test-dev-config.log`](evidence/test-dev-config.log) |
| `node --test scripts/verification/harness-safety.test.mjs` | PASS, 12/12 | [`harness-safety.log`](evidence/harness-safety.log) |
| `pnpm test:int` | FAIL; M2A `beforeAll` timeout at 30 seconds; 7/8 files passed, 41 passed and 5 skipped | [`test-int.log`](evidence/test-int.log), run `20261216T130028Z-9d7d902e` |
| `node scripts/verification/run-int-tests-altorder.mjs` | FAIL; M2B test timeout at 5 seconds. M2F 5/5, M2E 5/5, M2D 4/4 and M2C 5/5 passed first. | [`alternate-integration.log`](evidence/alternate-integration.log), run `20261216T130726Z-b8bfeb02` |
| `node scripts/verification/verify-m2f-upgrade.mjs` | PASS; populated M2E data and M2F foreign-key checks | [`m2f-upgrade.log`](evidence/m2f-upgrade.log), run `20261216T131303Z-d2debdc9` |
| `pnpm verify:m2e:ramanam` | PASS; 1 browser test, three payments and receipts, seven viewport checks | [`m2e-ramanam.log`](evidence/m2e-ramanam.log), run `20261216T131659Z-860f6595` |
| `pnpm verify:m2f:ramanam` | PASS; 1 browser test and M2F T1/T2/T3 database assertions | [`m2f-ramanam.log`](evidence/m2f-ramanam.log), run `20261216T132117Z-a4895741` |
| `pnpm verify:m1 --stage 7` | PASS, exact manifest SHA | [`m1-stage7.log`](evidence/m1-stage7.log), run `20261216T132320Z-ecda4f4b` |
| `pnpm verify:m1` | FAIL at Stage 2, exact manifest SHA; did not reach remaining stages | [`full-m1.log`](evidence/full-m1.log), run `20261216T132925Z-82f8d2d8` |

## Complete M1 failure

The full command started at `2026-12-16T13:29:25Z` with host Node `v24.13.1`, pnpm `11.29.1` and Docker `29.5.3`. The clean `node:24.24.0-alpine` stage remained in package linking after reporting 516 of 517 packages for over 30 minutes. The isolated container was stopped after remaining idle; the committed command exited 1 and wrote a FAIL manifest. Cleanup reported `ok: true`. It did not create a run-owned database or reach host regression, migration or browser stages.

The earlier full M1 PASS `20261216T122857Z-bf9e5220` was at `b51d657`. Since the tracked application/test/harness diff from `b51d657` to `efed325` is empty, it remains useful supporting evidence, but it is not a fresh successful run on the current evidence checkpoint.

## Focused probe runs

- M1A guard: `20261216T150104Z-3499a43e`, both forged contexts passed 3/3 and cleanup succeeded. This PASS reproduces the guard defect; it is not a safety pass.
- Stale close response and historical settlement UI: `20261216T144804Z-f864f630`, two browser cases passed as defect reproductions/positive UI evidence. Row-level T3 relationships and cleanup are in the run manifest under `evidence/`.

The copied harness manifests and source attribution are in [`evidence/manifests/`](evidence/manifests/) and [the attribution report](CHECKPOINT_AND_EVIDENCE_ATTRIBUTION.md).
