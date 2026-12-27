# Independent review handoff: M3B CP03

Base `a30c4a650020d1c03db7f77d5741faa18b54f2ea`, branch `Trupesh2`, uncommitted. 16 changed and 7 new files, hashes in `SOURCE_CHANGE_MANIFEST.json`. Treat this folder as read-only; write to your own.

## Reproduce

Use an isolated copy with its own `.git`, `docs` and `.verification-cache`, installed with `pnpm install --frozen-lockfile`. Copy `tools/` into your own package first: container names and state come from that folder's name.

1. `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm --filter @dineflow/api test`, `pnpm --filter @dineflow/guest test`, `pnpm --filter @dineflow/operations test`
2. `node scripts/verification/run-int-tests.mjs` (113). Do not run two of these in one copy at once.
3. `node --test scripts/verification/m3/claim-transition-preflight.test.mjs`
4. `M3B_ROOT=<copy> node tools/env-up.mjs`
5. `RUN=1 node tools/claim-e2e.mjs mine <copy>/apps/api <copy>/apps/operations/dist <copy>/apps/guest/dist claim race tabs nolocks lost r04 turnover expired widths`
6. `node tools/adapt-admission.mjs F:/DineFlow <copy>`, then `RUN=1 node tools/3-scenario.mjs T1 <copy>/apps/api <copy>/apps/operations/dist` (T1 to T8)
7. `node tools/preflight-proof.mjs`, `node tools/pg-activity-proof.mjs`, then `node tools/env-down.mjs`

To see the original failure, put only the new integration test on the base commit: 26 of 28 fail.

## Please challenge

1. Report decision 1: can the older route give anyone access without a waiter, or open a second way into a claimed visit?
2. Decision 2: can a copied or stale cookie be used to take over? Try a revoked, expired and foreign credential with a valid bootstrap.
3. Decision 3: can skipping the table limit be used to flood?
4. Does any refusal tell a stranger whether the holder expired?
5. Does the lock order (claim takes only the visit row) hold against closing, checkout, release and QR rotation?
6. Repeat `nolocks` many times. It is the timing-sensitive one and found three real faults.
7. Start Ordering with an unanswered first order: is anything resent or dropped?
8. The changed starting points in `GuestOrderRetry`, `GuestOrderSettlement` and `GuestCartPrivacy`: is any R04 coverage lost? (`G06_SUPERSESSION_FOR_CP05.md`)
9. The one-line barrier change in CP02's QR test: does it weaken anything?
10. Can the preflight say READY when it should not?

Commit only with separate owner authorization, under the approved Git identity, without a Claude co-author line.
