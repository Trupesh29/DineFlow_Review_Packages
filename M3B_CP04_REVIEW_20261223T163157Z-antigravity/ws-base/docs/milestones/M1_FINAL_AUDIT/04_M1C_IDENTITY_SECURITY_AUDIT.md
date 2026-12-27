# M1C identity and security audit

`auth.service.ts` uses Argon2id with 64 MiB memory and three iterations, 32 random bytes for session tokens, SHA-256 token storage, expiry and revocation checks, and fresh DB role/station lookup on each validation. `auth.guards.ts` checks Origin for mutations and a session-bound CSRF hash. `auth.controller.ts` sets HttpOnly session and production Secure cookies, and no-store responses. The seed requires explicit enablement, password, local database name, and nonproduction mode. Current protected operations endpoints have permission decorators and kitchen checks restaurant plus assignment.

Source-confirmed defects/risks: F-01 username-rotation bypass of the login limiter; F-02 permission guard permits an endpoint lacking metadata. `runDemoSeed` directly exported for tests bypasses CLI target-name check, so test callers must enforce isolated DB identity; production-mode and password checks remain inside the function. Credential-change revocation is a helper, but no credential administration endpoint exists yet. Socket auth is only a helper; no subscribed resource rooms exist.

The 12 auth integration cases did **not** execute successfully in this audit because PostgreSQL timed out. Source review is not a replacement for live negative tests. Status: **CONDITIONAL PASS**.
