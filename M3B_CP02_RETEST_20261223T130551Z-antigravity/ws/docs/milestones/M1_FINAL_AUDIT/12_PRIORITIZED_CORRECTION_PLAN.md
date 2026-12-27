# Prioritized correction plan

## Mandatory M1 corrections

1. **F-01:** In `auth.service.ts` and limiter tests, add a bounded per-IP throttle alongside the per-login bucket. Preserve generic 401, existing 429 contract and single-instance scope. Acceptance: rotating login identifiers from one IP is throttled; ordinary valid login and bounded memory pass.
2. **F-04:** Restore isolated Docker access; verify database identity before migrations/tests; rerun `test:int`, empty-db migrations, hardened seed, Nginx routing, Playwright, patched Node 24.24.0, and frozen-lockfile install. Preserve development DB and M1A volumes. Acceptance: dated command outputs, exit codes, test counts and screenshots under evidence, with no shared DB reset.

## Nonblocking improvements

3. **F-02:** Require explicit permission metadata or add a route inventory test before M2 endpoints. Preserve public health/login and authenticated `/auth/me` semantics. Acceptance: unannotated operational endpoint cannot silently allow every authenticated role.
4. **F-05:** Reconcile untracked spike and tools with the intended repository artifact, without deleting user files. Acceptance: an intended clean checkout contains the needed M1A evidence.

## Approved future-milestone work

5. **F-03:** When M2 introduces station assignment writes, validate user/station restaurant equality transactionally and test invalid assignment. Preserve current scoped kitchen reads.
6. Design M2 transaction boundaries, idempotency, version checks, resource-scoped socket subscriptions and reconnect refetch with new domain code. Do not implement them during this audit. G03–G05 need owner approval where affected.

## Optional enhancements

Pin the PostgreSQL image digest once the team selects an update process. Avoid dependency upgrades solely to satisfy this audit.
