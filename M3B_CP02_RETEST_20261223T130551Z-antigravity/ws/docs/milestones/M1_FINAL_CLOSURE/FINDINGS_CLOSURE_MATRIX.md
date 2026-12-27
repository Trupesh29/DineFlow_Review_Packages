# M1-FC.2 Findings Closure Matrix

| Finding ID | Prior Codex Status | M1-FC.2 Implementation & Evidence | Current Status |
| --- | --- | --- | --- |
| **F-01** | PARTIALLY RESOLVED | `parseTrustProxySetting()` + `TRUST_PROXY` env validation + unit tests + live 2-client concurrent Docker Nginx test (`CLIENT_A_429_OK`, `CLIENT_B_200_OK`) + untrusted direct spoofing test (`429`). | **RESOLVED BY IMPLEMENTATION — REVERIFICATION PENDING** |
| **F-02** | PARTIALLY RESOLVED | `resolveRouteAuthorizationPolicy()` in both `StaffAuthGuard` and `PermissionsGuard` + NestJS `DiscoveryService` automatic controller discovery test + negative unclassified controller test. | **RESOLVED BY IMPLEMENTATION — REVERIFICATION PENDING** |
| **F-03** | DEFERRED WITH ACCEPTANCE CONDITIONS | Preserved unchanged. `seed.ts` verified same-restaurant only; transactional + DB-level validation mandatory when M2 introduces station-assignment write endpoints. | **DEFERRED BY APPROVED SCOPE** |
| **F-04** | BLOCKED | Committed `pnpm verify:m1` (`scripts/verification/verify-m1.mjs`) orchestrating Stages 1–8 (Preflight, `node:24.24.0-alpine` cached frozen install, Backend regression, uniquely named disposable DB, HTTP/HTTPS Nginx + F-01 proxy + all 4 Playwright specs + 6 viewports, M1A compatibility). | **RESOLVED BY IMPLEMENTATION — REVERIFICATION PENDING** |
| **F-05** | INDEPENDENTLY VERIFIED RESOLVED | Preserved intact; `postgres:17-alpine` digest pinned in `compose.yaml`; `.verification-cache/` gitignored. | **INDEPENDENTLY VERIFIED RESOLVED** |
