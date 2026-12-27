# DineFlow — M2G Verification Command Ledger

All logs are preserved verbatim under [docs/milestones/M2G/evidence/](file:///F:/DineFlow/docs/milestones/M2G/evidence/). Failures and retries are retained alongside passing reruns without omission.

---

## 1. Final Candidate Verification Gate (`3a434b097b3581638b7743f019f360c9eda8f7e0`)

| # | Command | Result | Duration | Run ID / Counts | Log |
|---|---|---|---|---|---|
| `final-01` | `pnpm typecheck` | PASS (`0`) | 53.2s | 7 workspace projects | [final-01.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-01.log) |
| `final-02` | `pnpm lint` | PASS (`0`) | 57.5s | `eslint apps packages` | [final-02.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-02.log) |
| `final-03` | `pnpm test` | PASS (`0`) | 27.2s | `39/39` (`34` api + `4` ops + `1` guest) | [final-03.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-03.log) |
| `final-04` | `pnpm test:dev-config` | PASS (`0`) | 2.8s | `7/7` | [final-04.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-04.log) |
| `final-05` | `node --test scripts/verification/harness-safety.test.mjs` | PASS (`0`) | 134.8s | `13/13` | [final-05.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-05.log) |
| `final-06` | `node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs` | PASS (`0`) | 4.3s | `3/3` | [final-06.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-06.log) |
| `final-07` | `pnpm build` | PASS (`0`) | 70.4s | Contracts, API client, UI, API, Guest, Ops | [final-07.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-07.log) |
| `final-08` | `pnpm test:int` | PASS (`0`) | 681.7s | `9/9` files, `56/56` tests | [final-08.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-08.log) |
| `final-09` | `node scripts/verification/run-int-tests-altorder.mjs` | PASS (`0`) | 843.7s | `20261217T151736Z-6285a7ba` (`56/56`) | [final-09.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-09.log) |
| `final-10` | `node scripts/verification/verify-m2f-upgrade.mjs` | PASS (`0`) | 153.6s | `20261217T153140Z-fe12082c` | [final-10.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-10.log) |
| `final-11` | `pnpm verify:m2d:ramanam` | PASS (`0`) | 130.6s | `20261217T153503Z-cda5760d` | [final-11.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-11.log) |
| `final-12` | `pnpm verify:m2e:ramanam` | PASS (`0`) | 135.5s | `20261217T153714Z-1cc65c28` | [final-12.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-12.log) |
| `final-13` | `pnpm verify:m2f:ramanam` | PASS (`0`) | 171.1s | `20261217T153929Z-dac85a07` (`4/4`) | [final-13.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-13.log) |
| `final-14` | `pnpm verify:m2g:ramanam` | PASS (`0`) | 402.6s | `20261217T154226Z-b0207eeb` (`CP01`–`CP09`, `256726` paise) | [final-14.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-14.log) |
| `final-15` | `pnpm verify:m2g:responsive` | PASS (`0`) | 86.9s | `20261217T154904Z-0381350b` (`24/24` viewports) | [final-15.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-15.log) |
| `final-16` | `pnpm verify:m1` | FAIL (`1`) | 3422.1s | `20261217T155050Z-e271c433`: Stage 1 PASS, Stage 2 (Node `24.24.0-alpine`) PASS, Stage 3 `auth.int.test.ts:195,235` 5000ms CPU timeouts | [final-16.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16.log) |
| `final-16` (`--skip-node24`) | `node scripts/verification/verify-m1.mjs --skip-node24` | FAIL (`1`) | 1316s | `20261217T164947Z-b70b9581`: Stage 3 `m2c.int.test.ts:41` 30000ms hook & `auth.int.test.ts:235` 5000ms timeouts | [final-16-stages-3-to-7.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stages-3-to-7.log) |
| `final-16` (Stage 4 init) | `node scripts/verification/verify-m1.mjs --stage 4` | FAIL (`1`) | 139.4s | `20261217T171322Z-e1240905`: `waitForHttp(..., 25000)` on `3011` timed out | [final-16-stages-4-5-7.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stages-4-5-7.log) |
| `final-16` (Stage 4 retry 1) | `node scripts/verification/verify-m1.mjs --stage 4` | FAIL (`1`) | 166.6s | `20261217T171754Z-c079ef88`: `3011` restart & 429 passed; `3012` timed out at 25s | [final-16-stage4.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stage4.log) |
| `final-16` (Stage 5 init) | `node scripts/verification/verify-m1.mjs --stage 5` | FAIL (`1`) | 158.3s | `20261217T172213Z-acfd0634`: cold `8080/api/v1/health/ready` timed out at 25s | [final-16-stages-5-7.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stages-5-7.log) |
| `final-16` (Stage 7) | `node scripts/verification/verify-m1.mjs --stage 7` | PASS (`0`) | 175.2s | `20261217T172728Z-a11d5b48` | [final-16-stages-7-and-5.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stages-7-and-5.log) |
| `final-16` (Stage 5) | `node scripts/verification/verify-m1.mjs --stage 5` | PASS (`0`) | 256.8s | `20261217T173024Z-7b0532b4` (HTTP/HTTPS Proxy & E2E) | [final-16-stages-7-and-5.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stages-7-and-5.log) |
| `final-16` (Stage 4) | `node scripts/verification/verify-m1.mjs --stage 4` | PASS (`0`) | 143.5s | `20261217T173459Z-df16556f` (migrations, seeds, restart, 429, 503) | [final-16-stage4-rerun.log](file:///F:/DineFlow/docs/milestones/M2G/evidence/final-16-stage4-rerun.log) |

---

## 2. Preserved Prior Feature Commit Logs (`1ede9d00f7847507c4da9aeeb5c728fb50ea9034`)

Preserved in [docs/milestones/M2G/evidence/](file:///F:/DineFlow/docs/milestones/M2G/evidence/):

- `cmd-01.log`..`cmd-07.log`: `typecheck`, `test`, `test:dev-config`, `harness-safety`, `verify-m2g-ownership`, `build` (all `EXIT=0`).
- `cmd-08.log` (`1/56` timeout in `blocks old-station delivery...`), superseded by `cmd-08-rerun.log` (`56/56 PASS`, `668.6s`).
- `cmd-09.log` & `cmd-09-rerun.log` (`m2a` / `m2f` OS/DB timeouts), superseded by `cmd-09-rerun2.log` (`56/56 PASS`, `885.4s`).
- `cmd-10.log` (`verify-m2f-upgrade`, `PASS`), `cmd-11.log` (`verify:m2d:ramanam`, `PASS`), `cmd-12.log` (`verify:m2e:ramanam`, `PASS`).
- `cmd-13.log` (Test 4 `A10 Extended` stale version race), superseded by `cmd-13-rerun.log` (`4/4 PASS`).
- `cmd-14.log`: First `verify:m2g:ramanam` failure (`20261217T144654Z-69e8723c`) at `actor-harness.ts:323` (`Begin checkout` skipped while `settleMut` background invalidation was pending), which directly motivated commit `3a434b0` and the clean verification rerun on `3a434b0`.
