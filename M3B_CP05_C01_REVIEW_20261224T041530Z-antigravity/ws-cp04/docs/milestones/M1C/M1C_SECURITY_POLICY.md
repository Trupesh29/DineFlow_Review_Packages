# M1C — Security Policy & Defaults

## Configurable Session & Rate-Limit Defaults (Proposed)
- `STAFF_SESSION_TTL_SECONDS=28800` (8 hours)
- `LOGIN_RATE_LIMIT_MAX=10` per `LOGIN_RATE_LIMIT_WINDOW_SECONDS=60`

## Enforced Controls
- **No `localStorage`/`sessionStorage` tokens:** `df_staff_session` is `HttpOnly`.
- **Dev HTTP Exception:** `Secure` flag is enabled when `NODE_ENV=production`; local HTTP dev (`127.0.0.1:8080`) is explicitly isolated.
- **Session Fixation:** Every `POST /auth/login` issues a brand-new `StaffSession` row and token.
- **No User Enumeration:** Unknown email, wrong password, and disabled account all return `401 INVALID_CREDENTIALS` (`"Invalid email or password."`).
- **CSRF & Origin:** Mutating requests require matching `X-CSRF-Token` (constant-time `timingSafeEqual` against `csrfTokenHash`) and allowed `Origin`.
- **Session Revocation:** `AuthService.revokeUserSessions()` revokes all active sessions on account disable or permission change.
- **Redaction:** Request logger logs only `{ level, requestId, method, path, statusCode, durationMs }`; `GlobalHttpExceptionFilter` redacts internal errors.
