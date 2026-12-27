# M1-FC.2 independent acceptance verdict

## Verdict

**M1 CONDITIONAL — SPECIFIC BLOCKERS REMAIN.** The corrected application foundation passes the technical checks executed below. The remaining blocker is the *committed acceptance workflow*: `pnpm verify:m1` is unsafe to run unmodified because its browser stage migrates and seeds the persistent development database (`scripts/verification/verify-m1.mjs:25,283–285,308,422`) and writes screenshots into the historical M1D directory (`:365–370`). It also overwrites a tracked implementation evidence log (`:494`). These are material M1D resource-isolation and reproducibility defects, despite the successful audit-only adaptation. Make the committed harness use a run-owned disposable test database, write only to a new run evidence directory, and guarantee cleanup on every failure path. Re-run the corrected committed command end to end before calling M1 verified.

## Closure of previous findings

| Finding | Independent status | Evidence |
| --- | --- | --- |
| F-01 | RESOLVED for the tested local Docker deployment | `parseTrustProxySetting` accepts narrow explicit peers and rejects broad trust. Two separate Docker clients used the same Nginx proxy: client A hit 429 after rotated usernames and spoofed forwarding headers; client B independently got 200. Direct untrusted forwarding spoofing also hit 429. This requires `TRUST_PROXY=loopback,<Docker host peer>` in that deployment; the default `false` remains appropriate for direct access. |
| F-02 | RESOLVED | Both global guards call `resolveRouteAuthorizationPolicy` (`auth.guards.ts:31,106,159`), which rejects missing, conflicting and empty permission metadata. The passing unit test discovers controllers from `AppModule` via Nest DiscoveryService and checks a newly registered unclassified controller. |
| F-03 | DEFERRED WITH ACCEPTANCE CONDITIONS | No station-assignment write endpoint was added. Existing scoped reads and same-restaurant seed remain. Require transactional and database-level restaurant integrity before future assignment writes. |
| F-04 | PARTIALLY RESOLVED | Patched Node, host regression, empty database, HTTP/HTTPS, responsive and M1A checks passed independently. The committed harness's unsafe development DB writes prevent closing the reproducibility gate. |
| F-05 | RESOLVED (preserved) | Tracked spike and lockfile, production workspace exclusion, image digest pin and ignored private/generated files remain intact. |

## Technical acceptance evidence

- Clean isolated Node 24.24.0/pnpm 11.29.1 frozen install passed, including native Argon2, Prisma generation, typecheck, lint, both frontend builds and **18** unit/component tests (API 16, Guest 1, Operations 1).
- Host Node 24.13.1/pnpm 11.29.1 regression passed: typecheck, lint, build, **18** unit/component tests and **16** real PostgreSQL integration tests.
- A unique database on the verified DineFlow test container received both migrations. Missing seed flag/password and an unapproved target were rejected; double seed, API restart session persistence, spoofed direct IP rejection and unavailable-DB 503 passed. The database was dropped.
- Audit-only browser stage used a second unique disposable test database. Two-client proxied IP isolation passed. **3 HTTP Playwright tests** passed (auth, guest/operations routing, and responsive checks at 320/390/768/1024/1440/1920). **1 HTTPS Playwright test** passed (Secure/HttpOnly cookies, refresh, logout). Fresh 320 and 1440 screenshots show the expected form-first mobile and split desktop login composition. The database, containers and network were removed.
- M1A passed **4** unit/component and **3** real database integration tests. An additional independent browser test passed real Guest write → Socket.IO → Operations refetch → reload/reconnect recovery, and the records persisted after API restart in another disposable database. The failed-write notification check is a mock-based unit test, not a real Socket.IO integration assertion; the source emits only after awaited Prisma create (`test-records.service.ts`).

The committed harness's stage-7 log inaccurately describes its three database integration tests as Socket.IO/reconnect checks (`verify-m1.mjs:475`); those cases were verified separately with the audit fixture. Remote CI was not run. G03–G05 remain separate policy gates. No M2 implementation was started.
