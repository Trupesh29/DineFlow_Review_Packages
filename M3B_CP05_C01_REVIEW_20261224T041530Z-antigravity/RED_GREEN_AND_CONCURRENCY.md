# M3B CP05 + CP05-C01 — Red/Green, Concurrency & Regression Summary

## Independent Runs Executed
| Check | Command / Scope | Result | Exit | Evidence |
|---|---|---|---:|---|
| Install / Prisma / Build / Typecheck / Lint | Isolated `ws` (57 files) | **ALL PASS** | `0` | `evidence/static-and-unit.jsonl` |
| `claim-transition-preflight.test.mjs` | Node test | **9/9 PASS** | `0` | `evidence/workflows/preflight-unit.log` |
| `verify-m3b.test.mjs` (gate negative controls) | Node test | **10/10 PASS** | `0` | `evidence/workflows/verify-m3b-controls.log` |
| API / Guest / Operations unit | Vitest | **58/58, 91/91, 63/63 PASS** | `0` | `evidence/workflows/{api,guest,ops}-unit.log` |
| Full API integration (default, uncached) | `run-int-tests.mjs` | **17 files, 199/199 PASS** (151.4s) | `0` | `evidence/workflows/api-int-default.log` |
| Full API integration (largest-first) | `int-order.mjs all` | **17 files, 199/199 PASS** | `0` | `evidence/green/int-largest-first.txt` |
| Full API integration (smallest-first) | `int-order.mjs all-reversed` | **17 files, 199/199 PASS** | `0` | `evidence/green/int-smallest-first.txt` |
| `order-number.int.test.ts` standalone | `int-order.mjs` | **13/13 PASS** (18s) | `0` | `evidence/green/order-number-standalone.txt` |
| `number-repeats.mjs` (C01 `13×20`) | Scratch copy | **260/260 PASS** (241s, all 13 at `20`) | `0` | `evidence/green/number-repeats.txt` |
| `two-processes.mjs` (2 procs + restart) | 12 rounds × 48 orders | **576/576 PASS, 0 violations, 0 deadlocks, `billsExact: true`** | `0` | `evidence/workflows/two-processes-c01.log` |
| `preflight-proof.mjs` (real DB) | Disposable clones | **12/12 PASS** | `0` | `evidence/workflows/preflight-proof.log` |
| `legacy-first-order` E2E | 6 tags | **6/6 PASS** | `0` | `evidence/workflows/e2e-legacy.log` |
| `claim-e2e` | 9 tags | **9/9 PASS** | `0` | `evidence/workflows/e2e-claim.log` |
| `release-e2e-2` (rerun w/ unique `RUN=3`) | 6 tags | **6/6 PASS** | `0` | `evidence/workflows/e2e-release-2.log` |
| `pos-draft-visit-2` (`C5-IND-02`, `RUN=4`) | 9 tags | **9/9 PASS** | `0` | `evidence/workflows/e2e-pos-2.log` |
| `qr-e2e-2` (`C5-IND-02`, `RUN=5`) | 7 tags | **7/7 PASS** | `0` | `evidence/workflows/e2e-qr-2.log` |
| Unadapted `T1–T8` M2 workflows | Real browsers | **8/8 PASS, 8/8 exact financial match** (`0` pageErr, `0` 5xx) | `0` | `evidence/workflows/scenario-T1..T8.log` |

## Preserved Non-Pass / Setup / `NOT_RUN` Items
- **`visit-journey-2` (`@journey`):** timed out at 30s waiting for `QR code for Table T5` (`evidence/workflows/e2e-journey-2.log`). First attempt failed on missing `pngjs` in `NODE_PATH` (`e2e-journey.log`).
- **First `release-e2e` & `pos-draft-visit` attempts:** clone name collision from reusing `RUN=1` with `label=mine`; passed `6/6` and `9/9` on rerun with unique `RUN=3`/`RUN=4`. First `qr-e2e` attempt passed an extra `<guest>` arg; passed `7/7` on rerun.
- **Independent C01 red-first on `ws-cp04`:** failed on import (`guest-admission.ts` overlay missing) — `evidence/red/cp04-order-number.txt`.
- **Not run in this session:** `C5-IND-01` (CP03 base `a30c4a6`), `460`+`60` non-C01 repeats, and `guest-claim`/`release`/`qr` → `m2a` pair-isolation reproduction (author evidence cited separately).
