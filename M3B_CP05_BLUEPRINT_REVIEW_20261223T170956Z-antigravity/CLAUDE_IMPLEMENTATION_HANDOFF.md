# M3B CP05 — Recommended Claude Implementation Handoff

*(Recommendation only — **NOT** implementation authorization. Requires explicit owner approval of `D5-1` through `D5-12` and separate implementation authorization.)*

## Starting Baseline
- Branch: `Trupesh2` | Commit: `d4c46dd31eadd984859d4cf5938c61ce4b09edf3` | Tree: `0fe43f00b7d94b92fa05879f87a01b89659bd9c2`

## Recommended Execution Order (Uncommitted on `Trupesh2`)
1. **Red-first on `d4c46dd`:** capture failing runs for `CP04-R-01` (both orders including `guest-claim` and `r04h`), legacy route open, and unverified-order recovery text.
2. **Test isolation (`D5-6`, plus `D5-12` if approved):** menu restore helper in `afterAll` + seed-state guard; keep fixed totals intact.
3. **Caller migration (tests first, route still open):** shared claim helper + historical unverified-order fixture; migrate 8 API test files one by one, then browser harness + M2 specs (unadapted).
4. **Close legacy route (`D5-1`, `D5-2`, `D5-3`):** `POST /guest/orders/initial` returns `410 CLAIM_REQUIRED` with zero DB access; keep `reconcile`; guest page never sends first order again.
5. **Lifecycle & cutover (`D5-4`, `D5-5`):** clear reject-first-then-POS refusal text; extend `claim-transition-preflight.mjs` + unit/real-DB tests.
6. **`G06` & storyboard (`D5-7`):** add `docs/decisions/G06_DIRECT_CLAIM.md` with disambiguation note; update `DECISIONS.md` pointer & storyboard; leave `G03` untouched.
7. **Small M3B gate (`D5-9` Option A):** registry + runner + negative controls (missing, skipped, stale, failed, leftover).
8. **Verification & handoff:** full API suite twice (no cache, opposite orders), unit/typecheck/lint/build, all M3B + unadapted M2 browser suites, seal external package, leave working tree uncommitted for Antigravity acceptance.
