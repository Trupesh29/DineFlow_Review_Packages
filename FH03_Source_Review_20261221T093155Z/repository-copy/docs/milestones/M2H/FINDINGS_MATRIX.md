# M2H — Correction Review & Findings Matrix

All application/test/harness commits made between frozen `m2g-verified` (`6a4a8da890d3a818154bc6830bd54cfe97249bd4`) and candidate `b557f417e8d34db0f647b8cfeef67c7614dbb4d7` are recorded here for independent Codex review.

| Commit | Files / Scope | Rationale & Observed Regression | Status / Residual Risk |
|---|---|---|---|
| `5d92348` | `verify-m2.mjs`, `scripts/verification/m2h/*`, `requirements-registry.json`, `baseline-inventory.json` | Implemented unified M2 acceptance controller, 12-domain registry, storage preflight, provenance/reuse guards, dual-method resource audit, independent finance verifier, and `EI-01`–`EI-12` negative controls | Verified in `smoke`, `targeted`, and `acceptance` on `b557f41` |
| `2dad13a` | `scripts/verification/verify-m1.mjs` | Bounded Stage 7 HTTP readiness wait (`60_000` ms) with early child process exit detection (test harness only) | Verified in M1 Stage 7 (`20261220T172052Z-bef4fad1`) |
| `ece48f5` | `apps/api/src/database/prisma.service.ts` | Explicit Prisma interactive transaction options `{ maxWait: 10_000, timeout: 15_000 }` to avoid spurious 5s defaults under host lock contention while preserving rollback/atomicity | Verified in `test:int` (56/56), `altorder` (56/56), and M2G master; runtime review recommended during Codex acceptance |
| `883b446`–`37b0ab0` | `auth.int.test.ts`, `auth.unit.test.ts`, `foundation.spec.ts`, `health/m2a/m2c/m2d/m2f.int.test.ts`, `guest/operations vitest.config.ts`, `verify-m2.mjs` | Bounded host-load timeouts for Argon2id (`memoryCost: 65536`), Vitest (`15_000` ms), integration hooks, and controller stage wall-clock limits under Windows 12 GB RAM / memory compression. Zero security parameters reduced | Verified in M1 Stages 2–5, `altorder`, and `acceptance` |
| `603280d` | `tests/e2e/m2g/actors/actor-harness.ts` | Wait for `Your order` dialog closure after guest submission rather than transient `Submit order` button text change (`Submitting order...`); waiter still asserts order arrival and confirmation | Verified in `m2g_concurrent_master` (`CP01`–`CP09`) and `T1`–`T8` |
| `220f806` | `apps/api/src/modules/outbox/outbox.service.ts` | Omit Node-clock `nextAttemptAt: new Date()` so PostgreSQL `DEFAULT CURRENT_TIMESTAMP` sets `next_attempt_at` in the same clock domain as `NOW()` | Verified in `realtime-auth-revocation.int.test.ts` (both orders) and M2G master |
| `ac96c93` | `tests/e2e/m2g/m2g-responsive.spec.ts` | Exclude buttons inside intentional `overflow-x: auto | scroll` ancestors (Ramanam category strip at `320px`) while keeping page-overflow (`0`) and genuine clipping checks strict | Verified in `m2g_responsive_and_a11y` (`24/24 PASS`) |
| `7ca9381` | `infrastructure/verification/nginx-http.conf.template`, `apps/api/src/main.ts` | Added `upstream dineflow_api` (`keepalive 32; keepalive_timeout 30s;`), `proxy_connect_timeout 5s`, and aligned Node `keepAliveTimeout = 65_000` / `headersTimeout = 66_000` after a transient `504` on `ac96c93` that never reached `api.log` | Verified in M1 Stage 5 HTTP/HTTPS + Socket.IO, M2G master, and `T1`–`T8`. Note: Docker NAT root cause is **not** claimed proven solely from subsequent PASS |
| `ff58f84` | `m2c.int.test.ts`, `realtime-auth-revocation.int.test.ts` | Restored shared `MenuItem` availability to `true` after negative availability test and filtered `available: true` with no variants/modifiers and deterministic ordering in RT-01 guest setup | Verified in both standard (`m1_foundation_complete`) and reverse-order (`altorder_integration`) 56/56 runs |
| `b557f41` | `apps/operations/src/workspaces/waiter/WaiterWorkspace.tsx` | Unified waiter sidebar badge onto `queryKey: ['staff', 'orders', 'PENDING']` matching `WaiterOrderInboxPanel.tsx` so badge and inbox cannot diverge under concurrent load | Verified in `@dineflow/operations` tests (`4/4`), `m2g_concurrent_master` (`CP01`–`CP09`), `m2d_browser`, and `T1`–`T8` |

## Environmental / External Incident (Closed)

- **`20261220T160900Z-311fd28d` (Stage 5 browser executable missing):** External Playwright install (`C:\Users\trupe\AppData\Local\ms-playwright\.links`) pruned `chromium_headless_shell-1259` mid-run. Reinstalled via `pnpm exec playwright install chromium` and passed cleanly in `20261220T172029Z-580e7800`.

## Open P0 / P1 Findings

- **None** (`0` open P0/P1 blockers in M2H scope).
