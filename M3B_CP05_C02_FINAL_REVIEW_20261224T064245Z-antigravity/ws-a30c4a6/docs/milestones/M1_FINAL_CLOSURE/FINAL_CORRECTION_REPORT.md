# M1-FC.2 Final Correction Report

**Project:** DineFlow (`F:\DineFlow`)  
**Prior Commit:** `534d7911aa46fd3f15a64bbf56f6b08c4189d8b6`  
**Date:** December 13, 2026  

---

## 1. Correction A — Trusted-Proxy Client-IP Handling (`F-01`)

- **Root Cause:** `TRUST_PROXY` previously supported only `'false'` or `'loopback'`. Behind Docker Nginx, client requests arrive through a Docker bridge/Docker Desktop peer rather than direct loopback, causing `req.ip` to collapse to the proxy peer when `TRUST_PROXY=false` or reject non-loopback proxy peers.
- **Fix (`apps/api/src/config/env.ts`, `apps/api/src/main.ts`):** Added `parseTrustProxySetting()` supporting `'false'` (default), `'loopback'`, or comma-separated explicit IPs / narrow CIDRs (IPv4 `>= /16`, IPv6 `>= /48`). Unsafe broad values (`true`, `*`, `all`, `uniquelocal`, `linklocal`, `0.0.0.0/0`, `10.0.0.0/8`) are rejected at env validation.
- **Docker Desktop Networking Note:** On Windows Docker Desktop, `host.docker.internal` resolves to `192.168.65.254` for container-to-host routing, while `com.docker.backend.exe` forwards container-to-host TCP connections onto Windows `127.0.0.1:3000`. Using `TRUST_PROXY=loopback,192.168.65.254` in the local verification harness trusts only the local Docker Desktop proxy boundary while `infrastructure/nginx.conf` overwrites `X-Real-IP` and `X-Forwarded-For` with `$remote_addr`.
- **Live Verification:** Two concurrent Docker client containers (`client-a`, `client-b`) on an isolated Docker bridge network hit the same Nginx proxy: `client-a` hit `429` after 10 rotating-login failures (even with spoofed `X-Forwarded-For`), while `client-b` succeeded (`200 OK`). Direct untrusted connections (`TRUST_PROXY=192.0.2.1`) cannot spoof `X-Forwarded-For`.

## 2. Correction B — Unambiguous Authorization Classification & Auto-Discovery (`F-02`)

- **Root Cause:** `PermissionsGuard` and `StaffAuthGuard` did not reject conflicting decorator combinations (e.g. `@Public()` + `@RequirePermissions(...)`) or empty `@RequirePermissions()`, and `auth.unit.test.ts` listed controllers manually.
- **Fix (`apps/api/src/modules/auth/guards/auth.guards.ts`, `apps/api/src/modules/auth/tests/auth.unit.test.ts`):**
  - Added `resolveRouteAuthorizationPolicy()` used by **both** `StaffAuthGuard` and `PermissionsGuard` to require **exactly one** valid classification (`@Public()`, `@AuthenticatedOnly()`, or non-empty `@RequirePermissions(...)`), rejecting missing (`AUTHORIZATION_POLICY_MISSING`), conflicting (`AUTHORIZATION_POLICY_CONFLICT`), or empty (`AUTHORIZATION_POLICY_INVALID`) metadata.
  - Replaced the manual 3-controller list in `auth.unit.test.ts` with NestJS `DiscoveryModule` / `DiscoveryService` / `MetadataScanner` automatic controller discovery across `AppModule`, plus a negative test proving an unclassified newly registered controller fails discovery.

## 3. Correction C — Centralized Demo Seed Safety (`apps/api/src/database/seed.ts`)

- **Root Cause:** CLI `main()` checked `DEMO_SEED_ENABLED=true`, while direct `runDemoSeed()` calls did not enforce `DEMO_SEED_ENABLED=true` or match `current_database()` against `DATABASE_URL`.
- **Fix:** Centralized `assertSafeDemoSeedEnvironment()` inside `runDemoSeed()` so **both** CLI and programmatic callers require `DEMO_SEED_ENABLED=true`, `NODE_ENV !== 'production'`, `DEMO_STAFF_PASSWORD` (`>= 8` chars), local host + approved DB name in `DATABASE_URL` (`dineflow_dev`, `dineflow_test`, `dineflow_m1d_verify`, or `dineflow_verify_<runId>`), and `SELECT current_database()` matching the configured target.
