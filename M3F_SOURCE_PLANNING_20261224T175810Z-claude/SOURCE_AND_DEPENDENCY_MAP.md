# Source and dependencies (commit 29a2615)

## A. Receipts and races

| What | Where |
|---|---|
| Number: `RCP-`, UTC date, 24 random bits | `apps/api/src/modules/billing/billing.service.ts:59-63` |
| Callers | `settleBill` 912, number at 1271; `resolveUncertainty` 1886, number at 1961 |
| The number is also stored in | Receipt snapshot (1276, 1966), audit entry (1346, 2055), saved answer of the request key |
| Uniqueness | Restaurant and number; one receipt for each payment (`schema.prisma:918-930`, M2E migration 114-116) |
| One effective payment for each bill | M2E migration, line 86 |
| Readers | Bill list and detail (358, 424, 489, 531), `getReceipt` 1433, cashier list and print card, guest bill |
| Request key | `common/idempotency/find-idempotency-record.ts`: takes a database lock **before** any row lock |
| Unknown database error | `common/filters/http-exception.filter.ts`: 500 INTERNAL_ERROR |
| Permission | `billing:settle`; historical bills `billing:settle_historical` |

**Order of locks when paying:** request key, visit, bill, then payment, receipt, bill update, audit, event, saved answer.

## B. Menu events

| What | Where |
|---|---|
| Eight menu actions | `menu.service.ts`: 134, 180, 254, 314, 420, 480, 542, 633. Only 633 stores an event |
| Rooms for `menu.*` | `realtime.gateway.ts`: stations named in the event, waiter, manager, owner; phones of open visits added at delivery |
| Delivery | Stored with the change, sent after commit, looked for every 250 ms |
| Operations screens | `lib/realtime.ts`: `menu.*` reads kitchen, staff and admin menus and the staff price question again |
| Guest screens | `lib/realtime.ts`: `menu.*` reads menu and price question again |
| Accepting a new price | Guest `CartDrawer.tsx:79-90`; staff `WaiterPosPanel.tsx` (PF-01, M3E) |
| Phone without a visit | Menu every 60 s; **the table itself never again** (`GuestTablePage.tsx:118-123`) |

## C. Sign-out

| What | Where |
|---|---|
| Client | `AuthContext.tsx:49-57`; button in `WorkspaceShellFrame.tsx` and `ForbiddenPage.tsx` |
| Server | `auth.service.ts` `logout`: revoke, tell the sockets, audit entry, answer |
| Reaction to being revoked | `lib/realtime.ts` `onRevoked`: removes and re-reads while the screen is still there |
| Where the connection exists | Cashier, kitchen, waiter always; **owner only on the Billing tab** (`OwnerWorkspace.tsx:28`) |
| Security token | `api-client.ts` `logoutStaff`: dropped even when the request failed |
| Staff orders | `posCarts.ts`: `claimPosCarts` 103, `releasePosCarts` 118, `assertOwner` 134. `posSubmission.ts`: `beginSubmission` 74, `endSubmission` 123 |
| Affected queries and mutations | 22 queries, 41 mutations in the operations app |
| Routes | 89 handlers in the API |

## D. Words and colours

| What | Where |
|---|---|
| Label | `WaiterFloorPanel.tsx:13`, shown at 440 |
| State | `sessions.service.ts:341-375` |
| Colours | `packages/design-tokens/tokens.css`; white text fixed in `packages/ui/src/primitives/Button.tsx` |

The registry lists no dependency between the nine requirements. In the source, B and C both touch `apps/operations/src/lib/realtime.ts`, so they go one after the other.
