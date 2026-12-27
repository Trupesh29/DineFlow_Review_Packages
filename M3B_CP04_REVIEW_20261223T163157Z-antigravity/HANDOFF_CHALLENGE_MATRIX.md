# M3B CP04 — Handoff Challenge Matrix (9 Exact Challenges + 3 Author Choices)

## 1. Nine Verbatim Handoff Challenges (`ANTIGRAVITY_REVIEW_HANDOFF.md`)

| # | Verbatim Challenge | Assessment / Evidence | Verdict |
|---|---|---|---|
| 1 | "Is every lock an acceptance waits for taken before the clock is read? Look for one I missed." | Verified `order-acceptance.service.ts:82,104,180,194-195`: `dining_sessions` (`:82`), `orders` (`:104`), `menu_items` sorted (`quoteInTx`), and `bills` (`:194`) are all locked **before** `decidePendingOrder` (`:195`) calls `new Date()`. `persistAcceptedLinesAndBillInTx` takes no new higher locks. | **PASS** |
| 2 | "Lock order against billing, closing, menu edits and the expiry sweep: any cycle?" | Canonical order `idempotency → table → visit → credential/order/task/request → menu_items (sorted) → bills` is preserved everywhere. Expiry sweep takes only `orders` rows via single `updateManyAndReturn`. **Zero cycle risk.** | **PASS** |
| 3 | "Can past approval give anything besides the order's eligibility? Another visit? An unverified order?" | `order-acceptance.service.ts:123`: `!cred \|\| cred.sessionId !== session.id \|\| (!live && cred.approvedAt === null)`. Same-visit check enforced; credential row is never mutated; unverified `PROVISIONAL` (`approvedAt === null`) stays refused. | **PASS** |
| 4 | "Refusals: compare all tables yourself, not with my helper." | Verified `release-pending-orders.int.test.ts` (53/53 green standalone, 22/53 red on `397f6091`) + negative control proves 6 planted mutations are caught across 18 tables (excluding only the 8 outbox delivery columns). | **PASS** |
| 5 | "Can the form ever release a phone it did not show, or release twice?" | `ReleasePhoneForm.tsx:46-55,66-85`: `staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false`. Sends exact `target.id` and `target.version`; on error/lost answer refetches once and reports exact server state without auto-retrying. | **PASS** |
| 6 | "Does the typed reason reach a guest by any path, including errors, events and session reads?" | `sessions.service.ts:1475` emits literal `'released'` on socket; `release-pending-orders.int.test.ts` (`D-F` / `CP04-ADD-01`) confirmed guest socket receives `'released'` and never receives `guest.revoked` outbox payload. | **PASS** |
| 7 | "Limiter: does a live phone still recover after a lost answer? Does anyone gain attempts?" | `sessions.service.ts:189`: `own` requires `status: 'APPROVED', revokedAt: null, expiresAt: { gt: new Date() }`. Released/expired phones are now counted against `claimTableLimiter`; live holder still recovers; `claimIpLimiter` applies to all. | **PASS** |
| 8 | "Late rejection is now refused. Is the staff message clear enough?" | `orders.service.ts:1022`: `'This order has already expired. Nothing from it will be prepared or charged.'` Clear, unambiguous, actionable. | **PASS** |
| 9 | "The three choices of mine in `IMPLEMENTATION_REPORT.md`." | See Section 2 below. | **PASS (owner-visible)** |

## 2. Three Author Implementation Choices (`IMPLEMENTATION_REPORT.md`)

| # | Verbatim Author Choice | Scope Alignment | Verdict / Action |
|---|---|---|---|
| 1 | "Floor texts: 'Ordering phone active', 'Phone expired, waiting for release'. 'Not yet verified' stays for no phone, so it also shows after a release." | Matches `MUST-02` and `D-03`; clear distinction between active, expired-awaiting-release, and no-phone states. | **COMPATIBLE** (no redesign) |
| 2 | "The internal event record keeps the reason; see limit 4 in `EXECUTIVE_RESULT.md`." | Acceptable internally today because `guest.revoked` is not forwarded to any screen; **mandatory constraint carried into M3C:** never forward `event_outbox.payload.reason` to guest rooms (or non-authorized staff views). | **COMPATIBLE WITH M3C CONSTRAINT** |
| 3 | "Choosing another table closes an open form." | Prevents releasing the wrong table's phone; matches `CP01` safety mindset. | **COMPATIBLE** |
