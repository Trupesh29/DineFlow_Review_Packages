# Risk and scope

| Risk | Where | How it was held |
|---|---|---|
| R1: a second way to get access survives | sessions, order acceptance | every caller searched; behaviour tested from a phone's point of view; statements recorded |
| R1: old orders become stuck or are charged | order acceptance, waiter inbox | reject, expiry and POS re-run on real screens; money compared |
| R1: the check of an unanswered first order breaks | reconciliation | not edited; its tests and the browser journey re-run |
| R2: staff or guests see a dead end | guest and waiter screens | component and browser tests |

## Changed, as listed in the work order
`sessions.controller.ts`, `sessions.service.ts`, `GuestTablePage.tsx`, `GuestOrdersView.tsx`, `WaiterOrderInboxPanel.tsx`, `api-client.ts` and affected tests. `orderSubmission.ts` needed no change.

## Changed, but not on your list
| File | Why |
|---|---|
| `orders/order-acceptance.service.ts` | It was a fifth way into the old approval: accepting an old order verified its phone, wrote a promotion grant, an audit entry and an event, and accepted the order. Sections 4.1 and 4.3 forbid both. |
| `orders/orders.service.ts` | its caller; three lines |
| `apps/api/package.json` | the new test file in the test list; no dependency |
| `workspaces/waiter/WaiterWorkspace.tsx` | one sentence still told waiters to "verify guest correlation references" |
| `scripts/verification/m3/m3b-registry.mjs` | the gate counts tests exactly: 8 instead of 7 in one file, and the new file with 18 |

## Removed from `sessions.service.ts`
`requestReplacement`, `authorizeGuestApprovalInTx`, `authorizeGuestApproval` and `promoteGuestCredential` had no caller left. Together they were the only code that could approve a phone without a claim.

**Kept:** `issueProvisionalInTx` and `issueProvisionalInternal`. Only test helpers use them, to build credentials the old policy left behind.

## Not touched
Schema, migrations, dependencies, `order-number.ts`, `WaiterPosPanel.tsx`, `ReleasePhoneForm.tsx`, `UnverifiedOrderNotice.tsx`, `orderSubmission.ts`, `orders.controller.ts`, the realtime gateway and the reason written on release.
