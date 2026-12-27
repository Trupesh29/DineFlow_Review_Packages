# DineFlow M3C — Combined CP06 + CP07 Independent Acceptance

## Verdict

**M3C INDEPENDENT ACCEPTANCE PASS — READY FOR OWNER FREEZE DECISION — NON-DEPLOYABLE**

- **Package:** `M3C_COMBINED_INDEPENDENT_20261224T104325Z-antigravity`
- **Repository:** `F:\DineFlow` | **Branch:** `Trupesh2`
- **Base HEAD:** `ca2027e5718f7b664b32426f5fcdae943bf48c8e` | **Tree:** `28be3078e40cd0872b6bff1db0e3c85a7434d177` | **Parent:** `d4c46dd31eadd984859d4cf5938c61ce4b09edf3`
- **Accepted Candidate Fingerprint:** `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c` (`26` modified, `3` added, `0` deleted, `0` staged)
- **Historical Untracked Files:** `1,118` paths (canonical SHA-256 `6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2`)
- **Historical M3 Packages Verified:** `32` / `32` packages, `5,797` / `5,797` indexed entries (`0` bad, `0` missing, `0` duplicate)

## Fresh Independent Results (Clean Isolated Scratch Copy + Owned Disposable DBs)

| Lane | Scope | Result | Exit | Notes |
|---|---|---|---|---|
| Isolated Build | `pnpm install --frozen-lockfile --prefer-offline`, `prisma generate`, `pnpm build` | PASS (6/6 workspaces) | `0` | Clean scratch copy `F:\DineFlow-m3c-ind-scratch` (removed after review) |
| `int-r1` (first run, preserved) | `retired-admission` (18/18), `legacy-first-order` (20/20), `guest-claim` (28/28), `realtime-auth-revocation` (10/10), `release-pending-orders` (53/53), `guest-revoked-sync` (10/16 — 6 × 5000ms timeout at `0.96 GiB` free RAM) | PARTIAL (5/6 files green, 6 timeouts, 0 assertion failures) | `1` | Preserved verbatim (`evidence/int-r1.json`, `evidence/int-r1.log`, `cleanupOk: true`) |
| `int-grs-rerun` (standalone, unchanged 5s timeout) | `guest-revoked-sync.int.test.ts` (privacy, 4 staff roles, kitchen/guest/neighbour exclusion, old poisoned stored event, rollback, late/duplicate events, cross-visit, 9×2×2 paused-handshake races) | **16/16 PASS** (`23s`, `0` timeouts) | `0` | Free RAM `1.81 GiB`; `cleanupOk: true` |
| Mutation Controls | `mutants.mjs` (5 broken variants: `kitchen told`, `guests of the visit told`, `whole payload forwarded`, `cashier forgotten`, `raw reason stored`) | **5/5 NOTICED** (`1m1s`) | `0` | Restored scratch copy after each mutant |
| Real-Browser `m3c/staff-sync` | `@sync`, `@snapshot`, `@visits` (fresh disposable DB clones, 2 real waiter browsers + manager/owner/cashier/kitchen + guest phone) | **3/3 PASS** (`26s`) | `0` | Zero console/page errors, zero HTTP 5xx |
| Real-Browser `m3b/release-phone` | `@stale` (fresh disposable DB clone) | **1/1 PASS** | `0` | Stale release form conflict safety confirmed |

**Fresh independent totals:** `145/145` integration tests passed across final green runs (`18+20+28+10+53+16`), `5/5` mutation controls noticed, `4/4` real-browser E2E scenarios passed. Zero P0/P1/P2 defects open.

## Key Independent Qualifications Confirmed

1. **CP06 `replacement-request` Bootstrap Qualification (`FRESH_INDEPENDENT`):** `POST /guest/sessions/replacement-request` returns identical `410 CLAIM_REQUIRED` (`no-store`) with zero DB statements (`statements() === []`), zero cookies, zero writes; origin (`403 UNTRUSTED_ORIGIN`), body schema (`400`), and IP rate limiter (`429 RATE_LIMITED`) execute first. Active routes (`claim`, `recover`, `initial/reconcile`) retain full bootstrap validation (`guest-claim` 28/28, `legacy-first-order` 20/20).
2. **CP06 Fifth Pathway (`FRESH_INDEPENDENT`):** `POST /staff/orders/:id/accept` refuses never-approved historical orders with `409 GUEST_CREDENTIAL_INVALID` (no kitchen task, no charge, no audit/event write); rejection and safe POS flow remain intact (`retired-admission` 18/18, `legacy-first-order` 20/20). Previously approved same-visit pending orders stay eligible within 15m (`release-pending-orders` 53/53).
3. **CP07 Privacy & Routing (`FRESH_INDEPENDENT`):** New release events store literal `'released'` in `operational_events.payload`; raw staff text remains ONLY in `audit_logs.details` and `guest_credentials.revoke_reason`; old poisoned stored events are projected through the strict 8-key `RealtimeInvalidationEventDto` allowlist without leaking private text; `WAITER`/`CASHIER`/`MANAGER`/`OWNER` receive `guest.revoked` once; `KITCHEN`, guest sockets, and neighbouring restaurants receive zero (`guest-revoked-sync` 16/16, `5/5` mutants noticed).
4. **G06 Documentation Delta (`FRESH_INDEPENDENT`):** Exactly lines `42` and `47` of `docs/decisions/G06_DIRECT_CLAIM.md` changed; all 28 prior CP07 files are byte-identical; zero runtime/test/script/config references to `G06_DIRECT_CLAIM.md`. Gate scope covers `347` files (`345` identical + `2` git-ignored `tsconfig.tsbuildinfo` caches).

## Protected Resources & Cleanup

- Owned disposable container `dineflow-m3b-cp05-e1010d5e-pg`, volume, and network removed (`remaining: {containers:[], volumes:[], networks:[]}`).
- Temporary scratch workspace `F:\DineFlow-m3c-ind-scratch` removed cleanly.
- Read-only 95-table DB fingerprint before vs after: `diffsVsBefore: []`, `testDbCount: 12` (`testDbListMatchesBefore: true`), all containers `default_transaction_read_only=on`.
- Repository `F:\DineFlow` unchanged: final candidate fingerprint `58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c` (`matchesExpected: true`).

## Boundaries

No staging, commit, tag, push, deployment, cutover, or M3D work was performed. Owner decision required to authorize the single local M3C commit and internal freeze.
