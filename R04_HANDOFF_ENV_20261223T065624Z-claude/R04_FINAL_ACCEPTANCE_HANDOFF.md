# R04 Final Acceptance Handoff

- **Candidate:** `469ebadd5271a622ea0c83f8c7517f015b1380f7` (`fix/r04-h-correction`)
- **Technical Acceptance:** PASS (`pnpm verify:m2` run `20261223T062045Z-6d4ad1f4`, 77 real-browser checks, `acceptanceEligible: true`).
- **Physical Phone Lifecycle (T3):** Core flow corroborated in DB + owner attestation (`R04_PHYSICAL_VERIFICATION_REPORT.md`).

## Pending Observation: Skydive A13 (Targeted Diagnosis Instructions for Claude Code)
- **Observation:** After manager sign-out during Skydive, `GET /api/v1/auth/me` and `GET /api/v1/billing/bills` returned HTTP `401`; no uncaught page exception was reported.
- **Required Independent Diagnosis (Do NOT assume harmless):**
  1. Distinguish expected unauthenticated `GET /api/v1/auth/me` on `/ops/login` from a stale protected `GET /api/v1/billing/bills` query firing after sign-out (e.g., TanStack Query cache/refetch or socket-triggered invalidation not cancelled on logout).
  2. Inspect `apps/operations/src/features/auth/context/AuthContext.tsx`, `CashierBillingFeature.tsx` / `OwnerWorkspace.tsx`, and logout cleanup to verify:
     - No unauthorized data exposure in UI state or cache after sign-out.
     - No stale UI flash or retry loop on `401`.
  3. Document severity (`P2`/`P3`/disposition) and whether a targeted fix is required before R04 freeze.

## Remaining Skydive / Physical `NOT TESTED` Items & Acceptance Gates
- Physical phone lost-response recovery, browser close/reopen during warning, residual cart branches, and duplicate-settlement refusal remain `NOT TESTED` on physical phone (separately verified in technical acceptance `469ebadd`).
- **R04 is NOT frozen.** Final acceptance requires owner review of this handoff, A13 disposition, and explicit freeze authorization.
