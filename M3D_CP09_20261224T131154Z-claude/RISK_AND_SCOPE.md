# Risk and scope (R1)

| File | Change |
|---|---|
| `apps/api/src/modules/orders/order-number.ts` | Numbers come from the sequence; the clock, random start, lock claim and 1,800 tries are gone |
| `apps/api/src/modules/orders/orders.service.ts`, `order-acceptance.service.ts` | One argument less at the two calls; same place |
| `apps/api/src/modules/menu/menu-quotation.service.ts` | FOR UPDATE to FOR NO KEY UPDATE, with the reason |
| `apps/api/src/modules/orders/tests/order-number.int.test.ts` | 13 checks of the old way replaced by 18 of the new one |
| `apps/api/src/modules/orders/tests/shared-dishes.int.test.ts` | New, 8 checks |
| `tests/e2e/m3d/guest-visit.spec.ts` | New, 1 browser journey |
| `apps/api/package.json`, `scripts/verification/m3/m3b-registry.mjs` | The new tests are registered with their counts |

No contract, screen, schema or dependency change.

## Old checks and where they went

| Old check | Now |
|---|---|
| Four same-moment pairs | Kept, with the clock and random source still held |
| Number of an earlier day skipped | Another day changes nothing; old numbers stay and are listed |
| Open order not waited for; number free again | Not waited for; the number becomes a gap (D-08) |
| Two instances, restart, repeated request, duplicate refused | Kept |
| Goes on into the next second; nothing free after 1,800 | Gone with that method; replaced by width, missing, exhausted, repeated and disguised-fault checks |
