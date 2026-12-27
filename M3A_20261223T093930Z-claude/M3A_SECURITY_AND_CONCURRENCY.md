# M3A security and concurrency design (A04, A08, A12)

Design only. Nothing here is implemented, and every test named is NOT_RUN. Evidence prefixes are defined in [M3A_SOURCE_AUDIT.md](M3A_SOURCE_AUDIT.md). Decisions (D-nn) are in the [decision register](M3A_DECISION_REGISTER.md).

## 1. Direct claim transaction

`POST /guest/sessions/claim`, called only when the guest presses **Start Ordering**.

**Before the transaction:** claim rate limit, then the existing bootstrap check (cookie, CSRF, expiry, visit match) at `api:sessions/sessions.service.ts:101-137`.

**Inside one transaction:**
1. Lock the visit row `FOR UPDATE`. This is the lock that release, submission, checkout and closure already use.
2. Re-read the bootstrap. It must not be revoked.
3. The visit must be OPEN, the table active and enabled, and its QR equal to the one sent.
4. Find the **holder**: a credential of this visit that is APPROVED, or EXPIRED with `approvedAt` set and `revokedAt` empty.
   - Held by this bootstrap, unexpired and inside the recovery window: rotate the token and return 200. This is the lost-response repeat.
   - Any other holder: `409 TABLE_ALREADY_CLAIMED`.
5. Insert one APPROVED credential: `approvedAt` now, no approving staff member, expiry 8 h, bootstrap linked.
6. Write the audit row `guest.device.claimed` and the existing outbox event `guest.approved`.

**After commit:** set the cookies.

**Backstop:** if two claims ever got past step 4, `one_approved_credential_per_session` rejects the second. That error maps to `409 TABLE_ALREADY_CLAIMED`, not 500.

**No schema change is needed.** A stronger index covering expired holders is possible, but old visits longer than 8 hours may already break it, so it is not proposed.

**Browser rules**
- Check `GET /guest/session` first. A valid credential for this visit means no claim.
- Settle any unanswered first-order attempt **before** asking for a new bootstrap. A new bootstrap replaces the cookie that attempt needs.
- Hold a Web Lock around bootstrap and claim, so two tabs do not overwrite each other's bootstrap.
- After a lost claim response, repeat the claim with the same bootstrap.

## 2. Every credential transition

| From | Event | Result | Basis |
|---|---|---|---|
| No holder, visit OPEN | Claim | APPROVED | Approved |
| No holder, visit CLOSING or CLOSED | Claim | 409, nothing written | Approved |
| APPROVED, same browser | Refresh, new tab, reopen | Same credential | Approved |
| APPROVED, same browser, response lost | Claim again within 5 minutes | Same row, new token | Existing recovery rule |
| APPROVED, same browser, cookie lost after 5 minutes | Claim | 409; staff release needed | Existing recovery rule |
| APPROVED | Other browser claims | 409; menu stays available | Approved |
| APPROVED | 8 hours pass | EXPIRED, access denied | Existing |
| EXPIRED, not released | Any browser claims, including the same one | 409 until staff release | Approved, D-03 |
| APPROVED or EXPIRED | Staff release with a reason | REVOKED, sockets cut, bootstrap revoked | Existing service code |
| REVOKED, visit OPEN | New browser claims | New APPROVED credential, same visit | Approved |
| REVOKED | Old cookie or old bootstrap used | 401 | Existing |
| Any live state | Visit closed | REVOKED | Existing |
| PROVISIONAL from before the upgrade | Claim, read or upgrade | **Never promoted.** It expires within 15 minutes | Approved |
| PROVISIONAL already authorized by staff | Its browser promotes within 5 minutes | APPROVED, unless a holder exists | Existing; staff did verify it |

**Upgrade condition (D-13):** deploy M3B when no visit is open. Then no provisional credential or in-flight first order can exist, and the last two rows never arise.

**Pending orders after release (binding, now in M3B).** Acceptance now refuses an order whose credential is revoked or expired (`api:orders/order-acceptance.service.ts:137-146`). Rule (D-04, approved): if the credential was approved when the order was committed, a later release or expiry does not block confirmation or rejection. The guest access itself is never restored, and the order's own 15-minute limit still applies. The release dialog lists pending orders, so staff can reject any they do not trust.

## 3. Race table, both commit orders

S numbers are test numbers. Their link to scenarios SYNC-01 to SYNC-17 is in the [reconciliation](M3A_BLUEPRINT_RECONCILIATION.md).

The visit row lock decides the order unless another lock is named.

| ID | Race | First wins → result | Second wins → result | Change needed |
|---|---|---|---|---|
| S01 | Guest order vs POS order | Guest: PENDING, then POS adds its lines | POS: accepted, then guest PENDING | None; bill is recalculated from all accepted lines |
| S02 | Same dishes from two visits | Either: the other waits for the menu rows | Same | **Yes, F-NEW-04** |
| S03 | Claim vs claim | First gets 200, others 409 | Same | New claim |
| S04 | Claim vs closure | Claim: closure revokes it | Closure: claim gets 409 | New claim |
| S05 | Release vs submission | Release: 401, no order | Submission: order stays, can be confirmed | **Yes, F-NEW-03** |
| S06 | Release vs reconnect | Release: socket refused | Reconnect: joins, then is cut after commit | None; prove it |
| S07 | Submission vs begin-checkout | Submission: PENDING blocks finalization (`api:billing/billing.service.ts:107-118`) | Checkout: 409 `SESSION_NOT_OPEN` | Warn the cashier that pending orders can then only be rejected or withdrawn |
| S08 | Availability change vs confirm | Change: order refused by dish name | Confirm: snapshot kept, task made | Event for menus |
| S09 | Price change vs confirm | Change: price-changed refusal | Confirm: accepted price is historical | Event for menus |
| S10 | Confirm vs reject, withdraw or expire | One decision; the other gets 409 | Same | **Yes for expiry, F-NEW-07** |
| S11 | Reconcile vs late original (advisory lock) | Reconcile: key voided, original 409 | Original: COMMITTED | None |
| S12 | Numbering | Sequence gives each a different number | Same | **Yes, R04I-C-02** |
| S13 | Settle vs settle | One EFFECTIVE payment; the other replays or gets 409 | Same | None |
| S14 | Event missed vs reconnect | Refetch on connect gives REST state | Same | Prove it |
| S15 | Old response vs new visit | Response is ignored; its visit id differs | Same | Prove it |
| S16 | POS switch vs response | Only the sending visit's cart changes | Same | **Yes, R04I-C-04** |
| S17 | Two stations at once | Each sees only its own tasks | Same | None; prove it |
| S18 | Guest duplicate send (advisory lock) | First commits; the second returns the same order | Same | None; prove it |
| S19 | POS duplicate send, also from two tabs | First commits; the same key returns the same order | Two tabs could create two keys at the same moment | **Yes:** lock across tabs in M3E |
| S20 | POS order vs begin-checkout | POS: lines are on the bill before finalization | Checkout: 409 `SESSION_NOT_OPEN`, nothing written | None; prove it |
| S21 | Late response vs release | Release: the old response is ignored and restores nothing | Response first: shown, then cleared on release | None; prove it |
| — | Rotation vs opening a visit (table row lock) | Rotation: the new visit uses the new QR | Opening: rotation gets 409 | **Yes, F-NEW-05** |
| — | Closure vs next visit (table row lock) | Closure: CLEANING, then cleaning, then open | Opening is refused while occupied | None |

## 4. Lock order for new code

1. Idempotency advisory lock
2. Table row (open, close, clean, rotate, disable)
3. Visit row
4. Credential, order, task or request rows
5. Menu items, in id order
6. Bill
7. Display-number sequence. It takes no lock that another transaction waits for

**Fix for F-NEW-04:** use `FOR NO KEY UPDATE` instead of `FOR UPDATE` on menu items in the quotation service. It still blocks concurrent menu edits and other confirmations, and it does not conflict with foreign-key share locks. Inserting lines in id order as well would be a second safeguard, but it changes the line order users see, so it is not proposed.

**Fix for F-NEW-07:** make the acceptance update conditional on status PENDING and the expected version, and treat zero rows as `ORDER_ALREADY_DECIDED`.

## 5. Threat model

| Threat | Protection | What remains |
|---|---|---|
| Copied QR used from outside | Staff confirm every order; one device per visit; rate limits; staff release | **Accepted risk.** A remote person can claim an open visit first, hold it until staff release it, and see that visit's orders and bill. A QR is not proof of presence |
| Repeated remote claims after each release | Audit trail, claim limit, waiter POS keeps working, rotation after the visit | Nuisance remains possible |
| Guessing a QR | 96 random bits | Negligible |
| Stolen guest cookie | HttpOnly, Secure over HTTPS, hashes only in the database, release | Valid until release, expiry or closure |
| CSRF | SameSite=Lax, origin allow-list, session-bound token | A request with no Origin header is allowed, but still needs the CSRF token |
| Script in a note | React text, no raw HTML, normalization | Prove on every surface, including any future print view |
| Access across visits | Credential and bootstrap tied to a visit; closure revokes | Prove at the same table |
| Kitchen sees other stations | Station-scoped queries and rooms | Prove by REST and socket |
| Event sent to a revoked device | Revocation fence and socket cut | Fences are per process: one API process only |
| Protected calls after sign-out | Server revokes first; no data leaks | Noise only, R04F-A13 |
| Shared address: many diners, one IP | 40 requests a minute, shared by bootstrap, claim, recovery and first order (`api:sessions/sessions.service.ts:78`) | A busy room could be limited. See D-11 |
| Public menu and quote requests | None at the API | Load nuisance; not proposed for M3 |

## 6. Authorization matrix

✔ allowed, ✖ refused. "Own" means the caller's own visit or station.

| Endpoints | Public | Guest approved | Waiter | Kitchen | Cashier | Manager | Owner |
|---|---|---|---|---|---|---|---|
| Table lookup, menu, quote | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Bootstrap, **claim (new)**, recover | ✔ with bootstrap checks | – | – | – | – | – | – |
| Guest orders, bill, requests, receipt | ✖ | ✔ own | ✖ | ✖ | ✖ | ✖ | ✖ |
| Open visit, clean table | ✖ | ✖ | ✔ | ✖ | ✖ | ✔ | ✔ |
| Confirm, POS, **release device** | ✖ | ✖ | ✔ | ✖ | ✖ | ✔ | ✔ |
| Kitchen task actions | ✖ | ✖ | ✖ | ✔ own | ✖ | ✖ | ✖ |
| Kitchen availability | ✖ | ✖ | ✖ | ✔ own | ✖ | ✖ | ✖ |
| Checkout, settle | ✖ | ✖ | ✖ | ✖ | ✔ | ✔ | ✔ |
| Reverse, adjust, historical settlement | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ | ✔ |
| Tables, QR, menu administration | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ |

Source: `repo:apps/api/src/modules/auth/auth.constants.ts:31-84` and the route decorators. The guest guard and the staff guard use different cookies, so neither identity satisfies the other's routes.

| Events | Rooms today | Change |
|---|---|---|
| `order.*`, `kitchen.task.*`, `service.*`, `bill.*`, `session.*` | Role, station and visit rooms | None |
| `guest.approved` | Waiter, manager, owner, visit room | None |
| `guest.revoked` | **No room** (`repo:apps/api/src/realtime/realtime.gateway.ts:491-508`) | Add waiter, manager, owner. Never a guest room |
| `menu.updated` | Does not exist | Add for staff rooms and connected guests; ids only, no prices |

Browsers without a credential have no socket. They keep refetching on focus and before review, and the server refuses stale orders.
