# M1D Security Traceability & Test Matrix

**Milestone:** M1D  
**Date:** December 13, 2026  

---

| Requirement | Test Suite & Case | Status |
| --- | --- | --- |
| Argon2id password hashing & verification | `auth.unit.test.ts` — `hashes and verifies passwords with Argon2id` | PASS |
| SHA-256 session token hashing (no plaintext in DB) | `auth.unit.test.ts` + `auth.int.test.ts` — `stores Argon2id password hashes and SHA-256 session hashes` | PASS |
| Generic 401 for wrong password, unknown email, disabled account | `auth.int.test.ts` — `rejects wrong password, unknown email, and disabled account with identical generic 401` | PASS |
| Session fixation resistance, logout, expired/revoked/reused session rejection | `auth.int.test.ts` — `prevents session fixation, supports logout, and rejects reuse/expired/revoked sessions` | PASS |
| `Cache-Control: no-store` on `/auth/login`, `/auth/me`, `/auth/logout` | `auth.int.test.ts` — `sets Cache-Control: no-store on auth endpoints and rejects untrusted login origin` | PASS |
| Login untrusted `Origin` rejection (403) | `auth.int.test.ts` — `sets Cache-Control: no-store on auth endpoints and rejects untrusted login origin` | PASS |
| Missing/invalid CSRF token & untrusted Origin on mutation (403) | `auth.int.test.ts` — `enforces CSRF token and Origin validation on mutating requests` | PASS |
| Session-bound CSRF mismatch across sessions (403) | `auth.int.test.ts` — `rejects session-bound CSRF token from a different session` | PASS |
| Production `Secure` + `HttpOnly` cookie attributes (`NODE_ENV=production`) | `auth.int.test.ts` — `issues Secure cookies when NODE_ENV=production` | PASS |
| Bounded `LoginRateLimiter` (`maxEntries` + expired eviction) | `auth.unit.test.ts` — `bounds LoginRateLimiter storage via maxEntries and evicts expired entries` | PASS |
| Login throttling (429 after repeated failures) | `auth.int.test.ts` — `rate limits repeated failed logins with 429` | PASS |
| RBAC, kitchen station scope, session revocation, Socket.IO auth | `auth.int.test.ts` — `enforces RBAC, kitchen station scope, session revocation, and Socket.IO auth` | PASS |
| Cross-restaurant station isolation & client-supplied header rejection | `auth.int.test.ts` — `rejects cross-restaurant station access and ignores client-supplied role/restaurant headers` | PASS |
| Demo seed refuses `NODE_ENV=production`, missing flags/password, unapproved DBs | `auth.unit.test.ts` + `auth.int.test.ts` + `dineflow_m1d_verify` CLI runs | PASS |
| Browser auth bootstrap, redirect, reload, logout, identity switch, Guest isolation | `tests/e2e/auth-m1c.spec.ts` (via Nginx `127.0.0.1:8080`) | PASS |
