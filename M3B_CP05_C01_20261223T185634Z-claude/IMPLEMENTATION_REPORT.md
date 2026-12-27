# What changed against the CP05 candidate

| File | Change |
|---|---|
| `apps/api/src/modules/orders/order-number.ts` | **New.** `createNumberedOrder`: claim a number without waiting, insert unless it is taken, otherwise the next number |
| `apps/api/src/modules/orders/orders.service.ts` | Guest orders use it |
| `apps/api/src/modules/orders/order-acceptance.service.ts` | POS orders use it; the old number function is removed |
| `apps/api/src/modules/orders/tests/order-number.int.test.ts` | **New.** 13 checks |
| `apps/api/package.json` | Test file added to the integration list |
| `scripts/verification/m3/m3b-registry.mjs` | Test file added to the gate with its 13 checks |

Nothing else. No schema, migration, dependency, lockfile, contract, screen or document of the repository changed. Against frozen CP04 the candidate is now 40 modified and 17 added files.

- Exact list and hashes: `SOURCE_CHANGE_MANIFEST.json`
- Diff to the CP05 candidate: `evidence/c01-against-cp05.patch`
- Diff to frozen CP04: `evidence/candidate-complete.patch`

**What a guest or waiter notices:** nothing, except that orders no longer fail this way. If no number is free at all (1,800 orders in two seconds), the answer is "The order could not be numbered and was not placed. Please try again in a moment."
