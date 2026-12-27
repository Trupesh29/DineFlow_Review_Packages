# B. The bill list without a limit (M3G-N-14)

## What happens now (SOURCE_CONFIRMED)

`getBills` (`billing.service.ts:464-560`) does four things without a limit:

1. It loads every bill of the restaurant, settled ones too.
2. For each open bill it asks the blocker questions one after another.
3. It loads every unsettled bill again, to add up the open amount.
4. It loads **every payment ever made**, to add up the collected amount.

There is no index that starts with restaurant and status on `bills`. The route is `GET /billing/bills`, right `billing:read`, always limited to the own restaurant. A filter `status` exists; no page uses it. A wrong value goes to `parse` without a safe answer, and the general filter turns that into a 500 (`billing.controller.ts:45-47`).

**This breaks an approved rule:** "Pagination for history/list endpoints: `limit` capped, cursor stable, filters allowlisted" (`API_CONTRACTS.md:11`).

| Settled bills | Answer | Time, one user (exploratory) |
|---|---|---|
| 1 | 2 KiB | 23 ms |
| 300 | 243 KiB | 48 ms |
| 1,000 | 808 KiB | 92 ms |
| 3,000 | 2.4 MiB | 222 ms |
| 9,000 | 7.1 MiB | 698 ms |

About 0.8 KiB for each bill. This is sent for almost every event.

## Who uses the list

- The cashier page and the billing tab of owner and manager: queue, transactions, figures at the top.
- Tests: two places in `m2e.int.test.ts` read the list; four check access. `route-access.int.test.ts` and `scenarios.ts` check access. One of them (`m2e.int.test.ts:1270`) expects a settled bill in the plain list; that is why the plain call keeps the newest 50.
- No export or report uses it.

## Options

| Option | For | Against |
|---|---|---|
| **B1. Two views: open bills, and history in pages (recommended)** | Live reloads stay small; every old bill can be reached | Server, contract and page change |
| B2. Only cut the list to the newest N | Tiny | Old bills cannot be reached. Not allowed |
| B3. Pages by number (offset) | Easy | Bills are skipped or shown twice when one is settled meanwhile |
| B4. Filter in the page | No server change | The server still sends everything |

## Contract of B1

| Call | Answer |
|---|---|
| `GET /billing/bills?view=active` | Every bill that is not settled, with blockers, and the summary. At most 200, with a visible notice if there are more |
| `GET /billing/bills?view=history&limit=50&cursor=…` | Settled bills, newest first; limit 1 to 100; `nextCursor` or null |
| `GET /billing/bills` as today | Same fields as today, but only the newest 50 settled bills, plus `nextCursor` so that the cut is visible |
| `?status=…` | As today, settled ones in pages; a wrong value gets 400 |

- **Order:** `updatedAt`, then `id`, both descending. That is today's order plus a tie-breaker. The cursor holds both values; a broken one gets 400. It gives no access: restaurant and right are checked on every call.
- **A bill that changes meanwhile** moves to the front, and the live event reloads the first page. The history pages reload in sequence, so there is no gap between them.
- **I do not sort by payment time**, although an index exists: a settled bill without a valid payment would then vanish from the list.
- **Summary:** counted and added by the database, same meaning as today (all time).
- **Database change: none proposed.** The sort then reads all bills of the restaurant, but sends and keeps only one page. Check the query plan with 10,000 and 50,000 bills on throw-away data. Only if it needs over 50 ms, ask you for an additional index (new migration, M3-MIG-01/02, order-number sequence untouched).

## The page

- Queue from `view=active`. "Transactions" loads history when opened, with "Load older bills".
- The number at "Transactions" comes from the summary, not from the length of the loaded list.
- **Trap:** after an action, `reconcileBillingCache` (`CashierBillingFeature.tsx:128-187`) adds up "collected" from the bills it has loaded. With pages, that sum would be wrong. It must keep the server's summary; the reload that follows at once brings the new one.
- History has its own key. It reloads on bill events, after a reconnect and after own actions, not on every kitchen event.
- Printing and correcting an old bill work as today, from its detail.

## Tests

- 0, 1, 50, 51, 300 and 9,000 settled bills; equal times; limit 0, 1, 100, 101; broken cursor.
- **Going through all pages gives every settled bill exactly once.** The same while bills are settled, corrected and reversed.
- Every bill reachable before is reachable after: settled, reversed, uncertain, unpaid exception.
- Summary equal to the old one, to the paisa, on the T1 to T8 data.
- Other restaurant, waiter, kitchen, guest: as today.
- Old page with new server, and new page with old server: documented result, no wrong money.
