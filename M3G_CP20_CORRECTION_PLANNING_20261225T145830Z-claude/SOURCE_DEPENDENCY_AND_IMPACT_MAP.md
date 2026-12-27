# Who depends on what

## Path of a bill change

Order, kitchen, service or bill action → transaction with outbox event → sender (every 250 ms, 20 at a time) → `df:invalidation` → `realtime.ts` → reload of list and open bill → `billing.controller.ts` → `getBills` / `buildBillDetail` → up to 10 connections.

| Place | Line | Role |
|---|---|---|
| `apps/operations/src/lib/realtime.ts` | 20-29, 35-65, 73-80 | Reconnect, events, lost access |
| `apps/operations/src/app/providers.tsx` | 5 | Library defaults: three repeats |
| `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx` | 78-103, 112-124, 128-187, 232-270 | List, choice, open bill, own sums, payment |
| `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx` | 206, 296 | Also marks billing as old |
| `apps/operations/src/features/auth/context/AuthContext.tsx` | 59, 76, 131, 152 | Empties the data on sign-in and sign-out |
| `packages/api-client/src/client/api-client.ts` | 610-617 | Calls |
| `apps/api/src/modules/billing/billing.controller.ts` | 36-49 | Route and right |
| `apps/api/src/modules/billing/billing.service.ts` | 464-560 | The list |
| `apps/api/src/database/prisma.service.ts` | 16-23 | Pool of 10, 3 s, 15 s |
| `apps/api/src/common/filters/http-exception.filter.ts` | 13-15 | Unknown fault becomes 500 |

## Effect on earlier work

| Earlier | A | B | C | D |
|---|---|---|---|---|
| M3B visits and access | reconnect, sign-out: test again | none | claim and release wait for the same lock: test again | none |
| M3C admission and live events | event order: test again | none | Start Ordering: test again | none |
| M3D order numbers, sold out | kitchen list reload | none | number is given inside the same transaction; ends with it | order-number log line stays |
| M3E carts, request keys | POS reload | none | **503 must lead to "check first"**: test again | none |
| M3F receipts, sign-out | sign-out must stop reloads | printing an old receipt | settle with the same key: test again | none |
| T1 to T8, books | figures the same | **summary the same** | no half payment | none |

## Seen on the way, not part of this plan

| Point | Kind |
|---|---|
| If a reload of the bill list finally fails, the page shows the error in place of the list it already has (`CashierBillingFeature.tsx`, `billsQuery.isError` is asked first) | SOURCE_CONFIRMED, small |
| Open bills that end as "unpaid exception" stay in the queue for ever, so the queue can grow slowly. The limit of 200 covers it | SOURCE_CONFIRMED |
| `ARCHITECTURE.md` also asks for a regular check of active screens. With a live connection, staff pages other than the inbox have no timer | For the reviewer: was this settled earlier? |
| Order inbox every 4 s (M3G-N-02): 1.3 % of requests. It also lets old orders expire. **Leave it** | Measured |
