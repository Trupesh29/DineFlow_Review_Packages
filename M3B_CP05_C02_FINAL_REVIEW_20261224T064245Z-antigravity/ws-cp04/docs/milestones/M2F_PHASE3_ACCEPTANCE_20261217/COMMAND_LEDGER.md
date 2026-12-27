# Command and Run Ledger

All test and audit runs below target source SHA `d76dc461f0fe04b995425c45e79cfb48706b9bdd`. Audit-only probes are in `probes/`; test logs/manifests and the actual candidate evidence are linked below.

| Command / probe | Run ID | Result | Evidence |
|---|---|---|---|
| `pnpm build` | local build | **PASS, exit 0** | [build log](evidence/local-checks/build.log). All packages/apps built. Vite emitted a nonblocking chunk-over-500-KB warning. |
| Realtime handshake barrier probe | `20261217T051156Z-6484f1de` | Probe exited 0; **security regression reproduced** | [result](evidence/realtime-auth-race/20261217T051156Z-6484f1de/race-result.json), [log](evidence/realtime-auth-race/20261217T051156Z-6484f1de/vitest.log), [manifest](evidence/realtime-auth-race/20261217T051156Z-6484f1de/manifest.json). 1/1 instrumented measurement assertions passed, confirming the leak. |
| Realtime probe harness setup attempts | `20261217T050900Z-04725319`, `20261217T050945Z-c9272f18`, `20261217T051116Z-bbb2b7a8` | **Harness-only failures**, each exit 1; each owned DB removed | Their logs and manifests are retained under `evidence/realtime-auth-race/<runId>/`. Causes respectively: Vitest file discovery, dependency resolution from docs path, and invalid Prisma unique lookup in the probe. The final successful probe corrected the audit-only setup and did not modify application code. |
| Committed F01/F02 integration test (`m2f.int.test.ts`, `--testNamePattern F01`) | `20261217T051447Z-5fc09e5c` | **PASS, exit 0**, 1 selected passed, 4 skipped | [Vitest log](evidence/m2f-f01-f02/20261217T051447Z-5fc09e5c/vitest.log), [manifest](evidence/m2f-f01-f02/20261217T051447Z-5fc09e5c/manifest.json). |
| `pnpm verify:m2f:ramanam` | `20261217T051739Z-892dba73` | **PASS, exit 0**, 3/3 browser tests; persisted DB assertions pass | [copied manifest](evidence/m2f-browser-run/manifest.json), [Playwright status](evidence/m2f-browser-run/playwright-last-run.json), [summary and screenshot hashes](evidence/m2f-browser-summary.json). Original run: `docs/evidence/verification-runs/M2F_RAMANAM/20261217T051739Z-892dba73/`. |
| Committed M2D live account-revocation/queued-delivery test (`m2d.int.test.ts`, `--testNamePattern "post-revocation queued delivery"`) | `20261217T052454Z-6dbbef0c` | **PASS, exit 0**, 1 selected passed, 3 skipped | [Vitest log](evidence/m2d-live-revocation/20261217T052454Z-6dbbef0c/vitest.log), [manifest](evidence/m2d-live-revocation/20261217T052454Z-6dbbef0c/manifest.json). |
| Final resource inventory and comparison | `20261217T052621Z` | **PASS**, no differences | [final comparison](evidence/resource-comparison-phase3-final-after.json); raw before/after inventories and host port snapshots are in `evidence/`. |

## Not run on this candidate

The following were not executed after the material RT-01 regression was established: frozen reinstall; typecheck; lint; unit suite; full standard and alternate `pnpm test:int`; full `pnpm verify:m1`; full M2D/M2E suites; M2F populated upgrade verifier; and the remaining milestone regression commands. The stop condition avoided unnecessary expensive runs. Earlier candidate results remain historical only and are not presented as current SHA evidence.
