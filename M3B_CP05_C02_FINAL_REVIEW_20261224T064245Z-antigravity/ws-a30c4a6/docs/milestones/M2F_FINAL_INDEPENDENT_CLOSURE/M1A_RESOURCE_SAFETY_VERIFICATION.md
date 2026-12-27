# M1A Resource Safety Verification

## Harness provisioning

Source inspection confirms `scripts/verification/harness-lib.mjs` generates a random ownership secret, writes its SHA-256 proof to the resident marker, verifies current database/run/name/proof during provisioning, and stores the secret only in the in-memory resource registry for ownership-aware cleanup. `scripts/verification/verify-m1.mjs` provisions the Stage 7 database before running M1A integration tests and passes `DATABASE_URL`, `DINEFLOW_RUN_ID` and `DINEFLOW_M1A_OWNED_DB`.

Fresh `pnpm verify:m1 --stage 7` run `20261216T132320Z-ecda4f4b` passed at SHA `efed3255781a48756105a2f8714785ba6f578c63`. Its manifest shows Stage 7 PASS and cleanup of four processes and the run-owned database. The separate M1A integration and browser restart-persistence workflow passed in this run.

## Test-level ownership guard defect

The integration test guard in `engineering/spikes/m1a/apps/api-test/src/test-records.int.test.ts:20–52` differs from the harness:

- It checks that `DATABASE_URL` is local, port 5433 and has a disposable name.
- `DINEFLOW_M1A_OWNED_DB` is optional.
- `DINEFLOW_RUN_ID` is optional.
- The resident proof is checked only for 64 lowercase hex characters; the test has no secret or expected proof to compare with it.

Fresh run `20261216T150104Z-3499a43e` used a unique harness-provisioned database and ran the actual committed test file in two forged contexts:

1. A foreign marker ID and fake proof, with `DINEFLOW_RUN_ID` and `DINEFLOW_M1A_OWNED_DB` omitted. All 3 tests passed.
2. The current run ID and correct database name in both environment variables, but a fake proof. All 3 tests passed.

The two cases are recorded in [the probe result](evidence/m1a-forged-marker-probe-20261216T150104Z-3499a43e.json). The probe restored the real marker before `ResourceRegistry.cleanupAll()`. Cleanup removed the owned database with no error. No secret or real proof hash is present in the evidence.

Required correction: make run/database context mandatory and verify the marker's proof against a current-run secret or expected proof passed by provisioning. An environment-variable claim alone must not validate a forged marker.

## Persistent database protection

The inventory script fingerprinted `dineflow_ramanam`, `dineflow_dev`, `dineflow_test` and `dineflow_m1a_spike` before and after. The final comparison reports no protected table, database or container differences. The persistent M1A table remains `test_records = 4|10396bd7724d3e1e2b0051882ad20561`.

The earlier transient M1A write remains documented in the prior independent report at `docs/milestones/M2F_FINAL_ACCEPTANCE/RESOURCE_AND_CLEANUP.md`; this audit does not erase or reinterpret it.
