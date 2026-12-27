# DineFlow — Official M1 Foundation Freeze

**Project:** DineFlow (Sixth-Semester SGP, `F:\DineFlow`)  
**Final Independent Verdict:** **M1 VERIFIED — FOUNDATION READY**  
**Acceptance Date:** December 13, 2026  
**Accepted Commit SHA:** `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`  
**Local Baseline Tag:** `m1-foundation-verified` (annotated tag on `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`)  
**Independent Verification Run ID:** `20261213T064238Z-cfb1eb97` (`finalStatus: PASS`, exit `0`)

---

## 1. Milestone Acceptance Summary

| Milestone | Scope | Status |
| --- | --- | --- |
| **M0** | Product vision, blueprint v0.2, 61-board visual handoff, execution baseline | **COMPLETED** |
| **M1A** | Technology compatibility spike (NestJS 12, Prisma 7, PostgreSQL 17, React 19, Vite 8, Socket.IO) | **ACCEPTED** |
| **M1B** | Production monorepo, modular backend, health/readiness endpoints, Guest & Operations shells | **ACCEPTED** |
| **M1C** | Identity schema, Argon2id auth, DB-backed sessions, CSRF, RBAC, station/restaurant scope, login & role shells | **ACCEPTED** |
| **M1D & M1-FC/FC.2** | Foundation hardening, mobile login usability, repository refinement, reproducible verification harness | **ACCEPTED** |
| **M2** | Complete dining lifecycle (tables, dining sessions, menu, ordering, kitchen, billing) | **NOT STARTED (Locked pending G03–G05)** |

---

## 2. Original Audit Findings (`F-01` – `F-05`) Closure

| Finding | Severity | Closure Status | Summary |
| --- | --- | --- | --- |
| **F-01** | HIGH | **CLOSED** | Dual-dimension IP + IP-plus-login rate limiting, fail-closed capacity protection, restricted `TRUST_PROXY` (`parseTrustProxySetting`), and live 2-client Nginx proxied isolation verified (`CLIENT_A_429_OK`, `CLIENT_B_200_OK`). |
| **F-02** | MEDIUM | **CLOSED** | Unambiguous `@Public()` / `@AuthenticatedOnly()` / non-empty `@RequirePermissions(...)` enforcement in both `StaffAuthGuard` and `PermissionsGuard` plus NestJS `DiscoveryService` automatic controller discovery. |
| **F-03** | MEDIUM | **DEFERRED WITH CONDITIONS** | No station-assignment write endpoints exist in M1 (`seed.ts` writes same-restaurant only). Transactional + DB-level restaurant integrity required when M2 introduces assignment writes. |
| **F-04** | HIGH (Gate) | **CLOSED** | Committed `pnpm verify:m1` harness executed independently end-to-end (`20261213T064238Z-cfb1eb97`, `cleanup.ok: true`). |
| **F-05** | LOW | **CLOSED** | `engineering/spikes/m1a/` tracked cleanly, excluded from production workspace, `postgres:17-alpine` digest pinned, private skill archives gitignored. |

---

## 3. Harness Corrections (`H-01` – `H-05`) Closure

| Issue | Closure Status | Summary |
| --- | --- | --- |
| **H-01** | **CLOSED** | All mutating stages target run-owned disposable DBs on `5435` (`dineflow_verify_s4_*`, `dineflow_verify_s5_*`) and `5433` (`dineflow_verify_m1a_*`); `dineflow_dev` (`5434`) is never mutated. |
| **H-02** | **CLOSED** | Outputs written exclusively to `docs/evidence/verification-runs/M1/<run-id>/`; historical `M1C`, `M1D`, `M1_FINAL_CLOSURE`, and `M1A` artifacts remain untouched. |
| **H-03** | **CLOSED** | Stage 7 separates M1A unit (`4/4`, mock-based failed-write check), DB integration (`3/3`), and realtime browser E2E (`1/1`) + restart persistence (`2` records). |
| **H-04** | **CLOSED** | M1A realtime browser E2E (`e2e.spec.ts`) and API restart persistence integrated directly into `pnpm verify:m1` Stage 7. |
| **H-05** | **CLOSED** | `ResourceRegistry` + `evaluateOverallStatus()` + `7/7` safety tests (`harness-safety.test.mjs`) guarantee cleanup and fail closed on any stage or cleanup error. |

---

## 4. Verified Test Counts & Runtime Attribution

- **Clean Patched Runtime (`node:24.24.0-alpine`, `v24.24.0`, `pnpm@11.29.1`):** Frozen install (`517` packages), native `argon2`, Prisma `7.10.1` generation, `typecheck` (`7/7`), `lint`, `build`, and unit/component tests (**18/18**: `api` `16/16`, `guest` `1/1`, `operations` `1/1`) passed.
- **Host Runtime (`v24.13.1`, `pnpm@11.29.1`, Docker `29.5.3`):**
  - Harness safety tests (`harness-safety.test.mjs`): **7/7** passed.
  - Production unit/component tests (`pnpm test`): **18/18** passed.
  - PostgreSQL integration tests (`pnpm test:int` on `5435`): **16/16** passed (`health.int` `3/3`, `auth.int` `13/13`).
  - Disposable DB migrations, checksums, CLI seed rejections (`3/3`), double seed, API restart `/auth/me` (`200`), spoofed XFF (`429`), and `503 DATABASE_UNAVAILABLE`: **PASS**.
  - HTTP Nginx (`:8080`) + Vite preview (`5174`/`5175`): **3/3** Playwright specs (`auth-m1c.spec.ts`, `responsive-m1d.spec.ts` at `320`–`1920`, `foundation.spec.ts`) + 2-client proxied F-01 isolation.
  - HTTPS Nginx (`:8443`, `NODE_ENV=production`): **1/1** Playwright spec (`https-m1fc.spec.ts`).
  - M1A Spike (`5433`): **4/4** unit/component, **3/3** DB integration, **1/1** realtime Socket.IO browser E2E + API restart persistence (`2` records).

---

## 5. Accepted Architecture & Preserved Evidence

- **Architecture:** Domain-oriented NestJS 12 modular monolith (`apps/api/src/modules/`), Prisma 7 + PostgreSQL 17, feature-first React 19 + Vite 8 + Tailwind CSS 4 frontends (`apps/guest`, `apps/operations` with role-specific `workspaces/`), and separated shared packages (`design-tokens`, `ui`, `contracts`, `api-client`).
- **Preserved Sanitized Evidence Package:**
  - [manifest.json](evidence/manifest.json)
  - [verify-m1.log](evidence/verify-m1.log)
  - [checksums.sha256](evidence/checksums.sha256)
  - Screenshots: [m1d-login-320.png](screenshots/m1d-login-320.png), [m1d-login-390.png](screenshots/m1d-login-390.png), [m1d-login-1440.png](screenshots/m1d-login-1440.png), [m1a-guest-e2e.png](screenshots/m1a-guest-e2e.png), [m1a-ops-e2e.png](screenshots/m1a-ops-e2e.png)
- **Prior Reports:** [M1_FINAL_ACCEPTANCE README](README.md), [M1_HARNESS_CLOSURE](../M1_HARNESS_CLOSURE/FINAL_ACCEPTANCE_RUN.md), [M1_FINAL_FC2_AUDIT](../M1_FINAL_FC2_AUDIT/FINAL_VERDICT.md), [M1_FINAL_CLOSURE](../M1_FINAL_CLOSURE/FINAL_CORRECTION_REPORT.md), [M1_FINAL_AUDIT](../M1_FINAL_AUDIT/00_EXECUTIVE_SUMMARY.md).

---

## 6. Accepted Limitations & Pending Policy Gates

1. **Remote CI:** GitHub Actions CI has not been executed remotely (`NOT RUN`).
2. **Runtime Split:** Patched Node `24.24.0` was verified for clean install, builds, and unit tests; live PostgreSQL integration, proxy, and browser stages ran on host Node `v24.13.1`.
3. **Rate Limiter Scope:** Login rate limiting is single-instance in-memory (`maxEntries = 10_000`); Redis remains deferred unless horizontal scaling is approved.
4. **F-03 Station Integrity:** Same-restaurant transactional and DB-level enforcement is mandatory before introducing M2 station-assignment write endpoints.
5. **Realtime Authorization:** Production restaurant Socket.IO subscription authorization belongs to future M2+ domain implementation.
6. **M2 Policy Gates (`G03`–`G05`):** Static QR credential policy (`G03`), demo billing/tax/receipt policy (`G04`), and cancellation/abnormal-visit policy (`G05`) require project-owner approval before M2 begins.
