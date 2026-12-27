# Requirement traceability matrix

Statuses describe this independent audit, not historical reports. `NOT RUN` means no independent execution evidence.

| ID/source | Intended behavior | Implementation | Test/evidence | Status | Deviation and M2 effect |
| --- | --- | --- | --- | --- | --- |
| M1A compatibility, M0 baseline | Pinned workspace and real DB spike | `engineering/spikes/m1a/` (pre-existing untracked tree) | Historical M1A reports; not rerun | Implemented, insufficiently verified | Spike history cannot substitute for production checks |
| M1B workspace, baseline | API, two frontends, four shared packages | `apps/`, `packages/`, `pnpm-workspace.yaml` | `typecheck`, `lint`, `build` exit 0 | Verified pass | None for compile/build |
| M1B config/API, TRD | Validated env, health, errors, request IDs | `apps/api/src/config`, `common`, `modules/health` | Unit tests pass; DB readiness integration fails at unavailable DB | Conditional | Recheck live readiness before M2 |
| M1B routing | Same-origin guest, ops, API, sockets | `infrastructure/nginx.conf` | M1D historical E2E only | Not run | Live proxy regression required |
| M1B DB | Empty-db migration and isolation | `apps/api/prisma/migrations/`, `compose.yaml` | Docker denied; no independent empty-db run | Not run | Migration gate remains open |
| M1C identity | Individual accounts, roles, stations | Prisma schema, seed | Source and 12 API unit tests | Implemented, insufficiently tested | Integration suite blocked by DB |
| M1C sessions | Argon2id, opaque hashed token, expiry/revoke | `auth.service.ts`, `auth.controller.ts` | Source; auth integration 12 skipped | Implemented, insufficiently tested | Re-run live negative cases |
| M1C RBAC | Authenticated, permission and station scoped access | `auth.guards.ts`, `ops-workspace.controller.ts` | Source; live integration skipped | Partially verified | Default permission behavior needs tightening (F-02) |
| M1C login UI | Role shells, mobile login, tokens | `apps/operations/src/` | Build/component test; browser not run | Implemented, insufficiently tested | Visual and route verification required |
| M1D security | Bounded abuse prevention and hardened demo seed | `login-rate-limiter.ts`, `seed.ts` | Unit tests; source review | Partially implemented | Rotating-login bypass F-01 blocks M2 |
| M1D reproducibility | Patched Node, frozen lockfile, empty DB, E2E | M1D reports/scripts | Current host 24.13.1; Docker denied | Incomplete | Reproduce on patched runtime |
| G03–G05, baseline | Guest, finance and exception policies | Future M2 | No M1 implementation expected | Blocked by unresolved policy | Owner approval needed before affected work |
| M2–M8 scope | Restaurant lifecycle and analytics | Future milestones | Not applicable | Deferred by approved scope | No M1 defect |
