# M1C — Authentication Architecture

## Flow
1. `POST /api/v1/auth/login` (`@Public()`, origin-checked, rate-limited 10 attempts/60s per IP+login) verifies Argon2id password hash (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`).
2. On success, generates a 32-byte random opaque session token + 24-byte random CSRF token, stores **only** their SHA-256 hex digests in `staff_sessions`, writes `staff.login.succeeded` to `audit_logs`, and sets `df_staff_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production) + `df_csrf`.
3. `GET /api/v1/auth/me` returns authoritative `StaffIdentityDto` (`id`, `name`, `login`, `restaurantId`, `restaurantName`, `roles`, `permissions`, `assignedStations`, `homeRoute`) and `csrfToken` — never password hashes or session token hashes.
4. `POST /api/v1/auth/logout` requires valid `df_staff_session` + `X-CSRF-Token` + allowed `Origin`, marks `revoked_at = now()`, clears cookies, and returns `204`.
5. `authenticateStaffSocket` validates `df_staff_session` for future Socket.IO connections before any room join.
