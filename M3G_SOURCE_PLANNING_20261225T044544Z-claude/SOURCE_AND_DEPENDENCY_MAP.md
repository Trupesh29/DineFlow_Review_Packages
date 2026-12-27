# Source map

Every line below was compared with the frozen files by the tool that wrote this document.

| Place | Line | Meaning |
|---|---|---|
| `apps/api/src/database/prisma.service.ts` | 15 | Database pool: no maximum given, so the driver default of 10 connections; 3 s wait |
| `apps/api/src/database/prisma.service.ts` | 20 | Transaction limits: 10 s to start, 15 s to finish |
| `apps/api/src/realtime/realtime.gateway.ts` | 57 | Event sender wakes every 250 ms |
| `apps/api/src/modules/outbox/outbox.dispatcher.ts` | 74 | At most 20 events a pass, one after another |
| `apps/api/src/modules/sessions/sessions.service.ts` | 89 | Guest requests per address and minute: 40, fixed in the code |
| `apps/api/src/modules/sessions/sessions.service.ts` | 91 | Start Ordering per address and minute: 40, configurable |
| `apps/api/src/modules/sessions/sessions.service.ts` | 672 | Whole menu is read from the database on every request |
| `apps/api/src/common/filters/http-exception.filter.ts` | 6 | Unexpected errors become 500 and their cause is not logged |
| `apps/api/src/modules/orders/orders.controller.ts` | 86 | D-C02 route |
| `apps/api/src/modules/orders/orders.service.ts` | 415 | D-C02 service |
| `apps/api/src/modules/sessions/sessions.service.ts` | 44 | A guest bootstrap lives 30 minutes |
| `apps/api/src/modules/orders/orders.service.ts` | 698 | C06-F-03: the two fields are part of the repeat check |
| `packages/contracts/src/orders/index.ts` | 92 | C06-F-03 field 1 |
| `packages/contracts/src/orders/index.ts` | 93 | C06-F-03 field 2 |
| `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx` | 124 | Waiting phone asks every 20 s |
| `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx` | 196 | Menu every 60 s without a live connection |
| `apps/guest/src/features/cart/orderSubmission.ts` | 173 | Only caller of the D-C02 route |
| `apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx` | 50 | Order inbox asks every 4 s, connected or not |
| `apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx` | 35 | POS floor every 15 s when not connected |
| `scripts/verification/verify-m1.mjs` | 194 | M1 stage 1 touches the shared containers |
| `scripts/verification/m2g/api-runtime.mjs` | 68 | M2G builds the API from the commit, not from the files on disk |
| `scripts/verification/m2h/resource-audit.mjs` | 114 | A missing history file fails the M2 gate at the end |
| `scripts/verification/m2g/verify-m2g-env.mjs` | 376 | M2G test site is opened on every network address |
| `tests/e2e/m2g/scenarios/scenarios.ts` | 400 | The T3 request that failed once |

## What depends on what

| If this changed | These accepted things would need new proof |
|---|---|
| Database pool or transaction limits | Every order, payment and claim test (R1) |
| Event sender | M3C events, M3F menu events, M3F checkout races (R1) |
| Polling on phones | CP16 waiting phone, menu, turnover (R2) |
| Order inbox polling | Expiry of old pending orders: reading the list is what expires them (R1) |
| Accept request | CP04 release, CP06 refusals, repeat protection (R1) |
| Old first-order check | CP05 recovery, R04 lost answers (R1) |

**No product change is proposed.** So all of this stays as accepted, unless a measurement shows a defect and you approve a correction.

## Checked and fine

- 51 transactions: none uses a second database connection inside. So a full pool cannot lock itself.
- Hidden tabs do not poll.
- One live connection a page; no page opens two.
- The production proxy file `infrastructure/nginx.conf` has a route for live updates.
- The words old M1 and M2 browser files look for were compared with today's source. Nothing suspicious was found. This is a hint, not a test.
