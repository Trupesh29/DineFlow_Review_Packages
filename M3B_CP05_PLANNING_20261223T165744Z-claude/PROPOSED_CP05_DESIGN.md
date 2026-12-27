# Proposed CP05 design

Not approved. File level only; no code.

| File | Change | WS |
|---|---|---|
| `apps/api/src/modules/orders/orders.controller.ts` | First-order route answers `410 CLAIM_REQUIRED`; origin check still applies | 1 |
| `apps/api/src/modules/orders/orders.service.ts` | Remove `submitInitialGuestOrder` | 1 |
| `apps/api/src/modules/orders/order-acceptance.service.ts` | Two texts; codes unchanged | 2 |
| `packages/contracts/src/orders/index.ts`, `packages/api-client/src/client/api-client.ts` | Remove first-order types and method; keep the check | 1 |
| `apps/guest/src/features/cart/orderSubmission.ts`, `CartDrawer.tsx` | Never send a first order; check only | 1 |
| `scripts/verification/m3/claim-transition-preflight.mjs` and its test | Waiting orders, live credentials, migrations, index | 2 |
| **new** `scripts/verification/m3/` registry, runner, tests; one line in `package.json` | M3B gate | 6 |
| **new** API test support: claim helper, historical first order, menu restore and guard | Test only | 3, 4 |
| 11 API test files, 3 guest test files, 8 browser files | `LEGACY_TEST_MIGRATION.csv` | 3 |
| **new** browser spec: staff recovery, stale page, full journey | Test only | 2, 6 |
| **new** `docs/decisions/G06_DIRECT_CLAIM.md`; `DECISIONS.md`; storyboard | Documents | 5 |

**Not touched:** schema and migrations, kitchen, cashier, release form, claim, limits, realtime routing, G03, historical records, lockfile.

## Details that matter

- **The 410 needs no database.** It cannot be slowed, filled or raced. Text: "Please reload this page and press Start Ordering."
- **What an old page does with it:** a first attempt is dropped, the message shown and the cart kept. A repeated, unanswered attempt stays on record and is then checked. That is existing behaviour for any refusal.
- **Order of removal:** tests move first, the route closes last.
- **The gate** reads the frozen M3B list, runs each suite once in owned resources, and compares what ran with what was registered. It reuses the M2 rules for arguments and exit codes. It does not replace the M1 or M2 gate.

## Going back

Plain code. Reverting restores the old route. Both directions need zero open visits.

## Risks

| Risk | Answer |
|---|---|
| An assertion gets lost in 63 changed tests | Parity by script, step by step, independent review |
| The new file order reveals more leftovers | Expected; isolation comes first |
| The gate grows | Only the M3B list; D5-9 |
| A phone with an old page during cutover | No visit is open then; it gets a clear message |
