# Security re-verification

## F-01 rate limiting

`auth.service.ts:66–69` records an IP-wide bucket and an IP-plus-normalized-login bucket before credential lookup. Successful login does not reset either bucket. `login-rate-limiter.ts` retains active blocked buckets at capacity and fails closed when all entries are blocked. The live `auth.int.test.ts` includes 14 rotated identifiers, a valid 15th attempt and a 429 on attempt 16 while spoofing `X-Forwarded-For`; all 16 integration tests passed. This proves the direct path configured with `trust proxy=false`.

The production Nginx container reaches the API from a Docker bridge peer, not loopback. `main.ts:13` only offers `false` or `loopback`; `nginx.conf:11–12` overwrites forwarding headers with `$remote_addr`, but Express ignores them when the peer is non-loopback. Thus `req.ip` becomes the shared Nginx peer address. This is a source-confirmed deployment-path defect; a proxied HTTP reproduction remains necessary. The in-memory limiter remains single-instance by design.

## F-02 authorization

`PermissionsGuard` denies unclassified handlers; `/auth/me` and `/auth/logout` explicitly use `@AuthenticatedOnly`, while health and login remain public. Current operations endpoints carry permission decorators and station reads check restaurant and assignment. The unit inventory lists `AuthController`, `HealthController`, and `OpsWorkspaceController` manually (`auth.unit.test.ts`, route inventory test); new registered controllers can be omitted from that test. `@Public` short-circuits both global guards even if conflicting permission metadata is attached, and `@AuthenticatedOnly` with empty `@RequirePermissions()` is allowed. No current route has that conflict. Require unambiguous metadata and auto-discover the registered controller set before M2 adds routes.

## Seed and sessions

`runDemoSeed` checks nonproduction mode, explicit password and the connected database name. If `DATABASE_URL` exists it also validates allowed hostname/database name. The CLI entry requires `DEMO_SEED_ENABLED=true`; direct function calls do **not** require that flag, and connected database name alone cannot prove server identity. Tests call the function directly after verifying `dineflow_test`; future callers must retain this target guard. Seed upserts preserve existing staff passwords and roles, but repeatability on a newly empty DB was not independently rerun. Live tests cover expiry/revocation, CSRF, role and station scope, disabled accounts and no-store headers through the existing suite. No staff administration flow exists yet for credential changes.
