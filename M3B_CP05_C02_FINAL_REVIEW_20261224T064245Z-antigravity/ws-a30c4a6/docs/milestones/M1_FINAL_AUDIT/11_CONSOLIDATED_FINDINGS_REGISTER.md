# Consolidated findings register

## F-01 — HIGH — M1D — Login throttling bypass

`apps/api/src/modules/auth/auth.service.ts:62` keys limits by `IP:normalizedLogin`. Each new login name gets a fresh bucket; `login-rate-limiter.ts:13–18` also evicts the oldest bucket at capacity. Source-backed reproduction: call `checkAndRecord` with one IP and distinct login keys more than the per-key threshold; none reaches 429. Impact: distributed guessing across accounts and audit/DB load. Add an independent per-IP cap while retaining per-account controls; test rotation and bounded memory. **Blocks M2. Confidence: high.**

## F-02 — MEDIUM — M1C — Permission metadata defaults open

`apps/api/src/modules/auth/guards/auth.guards.ts:112` returns true when `@RequirePermissions` is absent. Current operations routes are annotated; this is a future route omission hazard, not a demonstrated current bypass. Require explicit public or permission metadata for operational handlers, or add an annotation audit test. Acceptance: an accidentally unannotated protected route cannot become accessible to all authenticated roles. **Does not block M2 if enforced before new endpoints. Confidence: high.**

## F-03 — MEDIUM — M1C/M2 — Cross-restaurant station assignment possible

`apps/api/prisma/schema.prisma`, `KitchenStaffAssignment`: separate FKs permit mismatched user/station restaurants. No current assignment-writing endpoint was found; current read endpoint checks restaurant. Ensure same-restaurant transactional validation and test cross-restaurant rejection with M2 administration. **Does not block M2 foundation; blocks station assignment feature acceptance. Confidence: high.**

## F-04 — HIGH (verification gate) — M1D — Live foundation not independently reproduced

`docs/milestones/M1D/M1D_REGRESSION_TEST_RESULTS.md` claims integration/proxy/fresh DB pass, but this host's `pnpm test:int` exits 1 on PostgreSQL timeout and Docker denies access. Root cause is environment access, not demonstrated product defect. Restore isolated container access and rerun M1D commands with sanitized outputs, viewport captures and exact runtime. **Blocks M2 acceptance, confidence: high for evidence gap.**

## F-05 — LOW — M1A/repository — Spike untracked

`git status --short` reports `?? engineering/` and `?? tools/`; the relocated spike is not in the current commit. Root cause is repository packaging state. Preserve user changes, decide intended tracking, and verify clean checkout contains the spike. **Does not block code development; affects reproducibility. Confidence: high.**
