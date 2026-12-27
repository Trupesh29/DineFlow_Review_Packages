# M1-FC Security Verification

**Date:** December 13, 2026  

---

## 1. F-01 Dual-Dimension Rate Limiting & Trusted Proxy IP

- **IP-wide limiter (`ipRateLimiter`):** `LOGIN_IP_RATE_LIMIT_MAX` (default `30`, window `60s`) keyed by `ipAddress`. Prevents username-rotation brute force while allowing legitimate staff sharing a restaurant network to sign in.
- **Per-account limiter (`accountRateLimiter`):** `LOGIN_RATE_LIMIT_MAX` (default `10`, window `60s`) keyed by `${ipAddress}:${normalizedLogin}`.
- **Capacity Protection:** When `buckets.size >= maxEntries` (`10_000`), `LoginRateLimiter` evicts expired entries first, then at most one unblocked entry (`count < maxAttempts`). If all slots are actively throttled, new keys fail closed (`429 RATE_LIMITED`) without evicting active throttle buckets.
- **Trusted IP:** `TRUST_PROXY` defaults to `'false'` (ignoring `X-Forwarded-For`). When `'loopback'` is explicitly configured behind Nginx, `infrastructure/nginx.conf` sets `X-Real-IP $remote_addr` and `X-Forwarded-For $remote_addr`.
- **Verified in:** `auth.unit.test.ts` (`fails closed at capacity...`) and `auth.int.test.ts` (`throttles rotating login identifiers from one IP and ignores spoofed X-Forwarded-For`).

## 2. F-02 Default-Deny Authorization & Route Inventory

- Every HTTP handler must explicitly declare `@Public()`, `@AuthenticatedOnly()`, or `@RequirePermissions(...)`.
- `PermissionsGuard` throws `ForbiddenException` (`AUTHORIZATION_POLICY_MISSING`) if metadata is omitted.
- Automated reflection test in `auth.unit.test.ts` (`enforces explicit authorization metadata on every HTTP route handler`) enforces this across `AuthController`, `HealthController`, and `OpsWorkspaceController`.

## 3. HTTPS Same-Origin Browser Verification (`https-m1fc.spec.ts`)

Verified against `node apps/api/dist/main.js` (`NODE_ENV=production`) behind `nginx:alpine` on `https://127.0.0.1:8443` using an isolated temporary self-signed certificate trusted via `--ignore-certificate-errors-spki-list` and `NODE_EXTRA_CA_CERTS`:
- `df_staff_session` issued with `Secure` + `HttpOnly` (`document.cookie` cannot read it).
- `df_csrf` issued with `Secure`.
- Authenticated refresh preserves session.
- Logout (`POST /api/v1/auth/logout`) validates session-bound CSRF and clears `df_staff_session`.
- Unauthenticated `/api/v1/auth/me` returns `401`.
