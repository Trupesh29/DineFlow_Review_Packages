# Independent review handoff: M3B CP04

You have no authority to commit from this file. Write to your own package; change neither this one nor the candidate source.

**Candidate:** `F:\DineFlow`, `Trupesh2`, base `397f6091f7710143020a668afdac48d2c8800f4c`, uncommitted. 5 modified and 5 new files; hashes and diff fingerprint in `SOURCE_CHANGE_MANIFEST.json`.

## Reproduce

Work in an isolated copy with `.git`, `docs` and `.verification-cache`. Copy `tools/` into your own package first: resource names come from that folder.

1. `pnpm install --frozen-lockfile`; generate the Prisma client; build `packages/*`; then `pnpm typecheck`, `pnpm lint`, `pnpm build`
2. **Red:** base commit plus only `release-pending-orders.int.test.ts`: `bash tools/int.sh <copy> <log> src/modules/orders/tests/release-pending-orders.int.test.ts`. Expect 22 of 53 failing
3. **Green:** the candidate, same command: 53. Whole suite: `node scripts/verification/run-int-tests.mjs`: 166. One run per copy at a time
4. `bash tools/run-repeats.sh <copy> <log> <counter file>`
5. `pnpm --filter @dineflow/operations test`, and api, guest
6. `M3B_ROOT=<copy> node tools/env-up.mjs`, then
   `RUN=1 node tools/release-e2e.mjs mine <copy>/apps/api <copy>/apps/operations/dist <copy>/apps/guest/dist swap decide expired stale checkout keyboard`
7. `claim-e2e.mjs`, `qr-e2e.mjs`, `spec-e2e.mjs`, `3-scenario.mjs` for regressions; `adapt-admission.mjs` first for the older specs
8. `node tools/env-down.mjs`; fingerprints by themselves; nothing may remain

A busy machine makes tests hit their 5 and 30 second limits. Run fewer at once; do not raise limits.

## Please check hardest

1. Is every lock an acceptance waits for taken before the clock is read? Look for one I missed.
2. Lock order against billing, closing, menu edits and the expiry sweep: any cycle?
3. Can past approval give anything besides the order's eligibility? Another visit? An unverified order?
4. Refusals: compare all tables yourself, not with my helper.
5. Can the form ever release a phone it did not show, or release twice?
6. Does the typed reason reach a guest by any path, including errors, events and session reads?
7. Limiter: does a live phone still recover after a lost answer? Does anyone gain attempts?
8. Late rejection is now refused. Is the staff message clear enough?
9. The three choices of mine in `IMPLEMENTATION_REPORT.md`.

## Known gaps

CP03-F-01 and the old route (CP05); other staff screens (M3C); full gates and load (M3G); real phones. The older admission specs fail unedited.
