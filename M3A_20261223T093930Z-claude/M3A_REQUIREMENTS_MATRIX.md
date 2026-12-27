# M3A requirements matrix

Generated from the same source as [REQUIREMENTS_REGISTRY.json](REQUIREMENTS_REGISTRY.json). Source commit `6f15076b`. **Every test is NOT_RUN.** "Source status" is what reading the code shows, not a test result.

- Requirements: 58 (57 mandatory). By source status: IMPLEMENTED 15, MISSING 20, PARTIAL 23. By milestone: M3B 21, M3C 2, M3D 16, M3E 7, M3F 9, M3G 3.
- Tests: 109 proposed. Every requirement has at least one test and every test serves at least one requirement.
- Evidence prefixes: `api:` = apps/api/src/modules/, `gst:` = apps/guest/src/, `ops:` = apps/operations/src/, `mig:` = apps/api/prisma/migrations/, `repo:` = repository root.
- The Area column names a subject area. For P01 to P10 and the 17 scenarios SYNC-01 to SYNC-17, see the [reconciliation](M3A_BLUEPRINT_RECONCILIATION.md). Scenario SYNC-nn and requirement M3-SYNC-nn are different things.
- Outside M3: G05-REQ-11 (exception workspace UI) stays deferred to M4.

## V01 QR and public access

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-QR-01 | QR | P1 | M3B | Each table keeps one permanent opaque QR locator, reused across visits | PARTIAL | Identifier exists and is unique; the panel shows a URL built from the operations origin | `api:restaurant/restaurant.service.ts:36`<br>`api:restaurant/restaurant.service.ts:301`<br>`ops:features/owner-config/TablesAndAreasPanel.tsx:248` | M3-I-QR-01, M3-T01, M3-PH01 |
| M3-QR-02 | QR | P1 | M3B | Owner previews, copies, downloads PNG and SVG, and prints codes singly or in a batch | MISSING | No QR image, copy, download or print; no QR library in any manifest | `ops:features/owner-config/TablesAndAreasPanel.tsx:248` | M3-E-QR-05, M3-E-QR-07 |
| M3-QR-03 | QR | P1 | M3B | A configurable HTTPS guest base address builds every QR URL; no LAN address or domain is written in the code | MISSING | No setting exists; phones need HTTPS because ordering uses secure-context browser APIs | `repo:apps/api/src/config/env.ts:40-73` | M3-U-QR-06, M3-I-QR-01 |
| M3-QR-04 | QR | P1 | M3B | Rotation is exceptional, confirmed and audited, and the backend refuses it transactionally during an active visit | PARTIAL | Rotation has no active-visit check, row lock, reason or warning text; guest orders compare the QR and would start failing | `api:restaurant/restaurant.service.ts:488-544`<br>`api:orders/orders.service.ts:503`<br>`ops:features/owner-config/TablesAndAreasPanel.tsx:290-306` | M3-I-QR-02, M3-I-QR-03 |
| M3-QR-05 | QR | P1 | M3B | Invalid or disabled tables are blocked; inactive, checkout, paid and cleaning tables are browse-only | IMPLEMENTED | Behaviour exists; wording must follow the claim model | `api:sessions/sessions.service.ts:488-492`<br>`gst:features/guest-access/pages/GuestTablePage.tsx:363-367` | M3-E-QR-08, M3-PH02 |
| M3-QR-06 | QR | P1 | M3B | Public browsing never reveals private visit data | PARTIAL | The response holds an opaque visit id and whether a device is approved; both are needed but must be an explicit allow-list | `api:sessions/sessions.service.ts:500-516` | M3-I-QR-04 |
| M3-QR-07 | QR | P1 | M3B | qrcode.react 4.2.0 is used only after compatibility, licence, dependency and scanning checks | MISSING | Approved conditionally; not installed or tried | `ops:features/owner-config/TablesAndAreasPanel.tsx:248` | M3-G-DEP-01, M3-E-QR-05, M3-PH01 |

## V02 Credential lifecycle

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-ACC-01 | Claim | P1 | M3B | Start Ordering explicitly claims the visit for one browser, with no waiter admission step | MISSING | Access starts as PROVISIONAL with the first order and needs staff verification | `api:sessions/sessions.service.ts:664`<br>`api:orders/order-acceptance.service.ts:148-155`<br>`gst:features/guest-access/pages/GuestTablePage.tsx:363-367` | M3-T01, M3-PH03, M3-I-ACC-03 |
| M3-ACC-03 | Claim | P1 | M3B | The same browser keeps access across refresh, tabs and reopening | IMPLEMENTED | HttpOnly cookie, 8 h; two tabs claiming together need a client lock | `api:sessions/sessions.controller.ts:265-281` | M3-E-ACC-10 |
| M3-ACC-05 | Claim | P1 | M3B | Expiry denies access and never reassigns the visit without staff | PARTIAL | Denial works; expiry frees the unique slot, so a claim rule must also see expired unreleased holders | `repo:apps/api/src/modules/auth/guards/auth.guards.ts:257-265` | M3-I-ACC-07 |
| M3-ACC-06 | Claim | P1 | M3B | Authorized staff release a device with a reason, audit and immediate revocation | PARTIAL | The API does all of this; no staff screen calls it. M3B adds a minimal control, M3C the full dialog | `api:sessions/sessions.service.ts:1240-1303`<br>`repo:packages/api-client/src/client/api-client.ts:412` | M3-I-ACC-08, M3-T03, M3-PH05 |
| M3-ACC-07 | Claim | P1 | M3B | Release or expiry changes no order, kitchen task, service request, bill, payment or reconciliation record, and pending orders stay confirmable | PARTIAL | Rows survive, but acceptance refuses a pending order whose credential was revoked or expired | `api:orders/order-acceptance.service.ts:137-146` | M3-I-ACC-09, M3-S05 |

## V03 Guest cart and ordering

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-GST-01 | Guest | P2 | M3D | Guest has Menu, Orders, Service and Bill with a contextual cart, search, categories, photos and details | IMPLEMENTED | Tabs, search, categories and details exist | `gst:features/guest-access/pages/GuestTablePage.tsx:568` | M3-E-GST-01, M3-E-GST-04 |
| M3-GST-02 | Guest | P1 | M3D | Cart is bound to QR and visit; only submitted quantities are cleared | IMPLEMENTED | Implemented in R04; must survive the claim change | `gst:features/cart/cartStore.ts:35-44` | M3-E-GST-02, M3-PH16 |
| M3-GST-03 | Guest | P1 | M3D | Server pricing is authoritative; unavailable dishes are refused by name, never substituted | IMPLEMENTED | Quote, submit and accept all re-check | `api:orders/order-acceptance.service.ts:187-207` | M3-I-GST-03, M3-S08, M3-S09 |
| M3-GST-04 | Guest | P2 | M3D | Price-required dishes offer staff assistance; only verified dietary data is shown | PARTIAL | Server refuses them; guest wording to be confirmed in the browser | `api:sessions/sessions.service.ts:572-579` | M3-E-GST-01 |
| M3-GST-05 | Guest | P1 | M3D | Guests follow item-level progress, further rounds, service requests without duplicates, bill and receipt | PARTIAL | Works; the guest order view does not show the guest's own notes | `gst:features/orders/GuestOrdersView.tsx` | M3-E-GST-04, M3-PH07, M3-PH08, M3-PH09, M3-PH10 |
| M3-GST-07 | Guest | P3 | M3D | Kitchen can mark its own station's dishes sold out (F-NEW-09) | PARTIAL | The API exists with station scope; there is no client method or screen. Becomes mandatory only if D-09 is approved | `api:menu/menu.controller.ts` | M3-I-GST-06 |

## V04 POS isolation

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-POS-01 | POS | P1 | M3E | Each POS cart belongs to a visit id, not a table number, and is independent | MISSING | One unkeyed cart; changing table empties it | `ops:features/waiter-pos/WaiterPosPanel.tsx:59`<br>`ops:features/waiter-pos/WaiterPosPanel.tsx:360-365` | M3-U-POS-01, M3-T05 |
| M3-POS-02 | POS | P1 | M3E | The target visit is explicit and can never change under a filled cart | MISSING | The panel falls back to the first open table while the cart stays (F-NEW-01) | `ops:features/waiter-pos/WaiterPosPanel.tsx:84-86` | M3-E-POS-02 |
| M3-POS-03 | POS | P1 | M3E | A delayed response affects only the visit that sent it | PARTIAL | Success handlers trim whatever cart is current (R04I-C-04) | `ops:features/waiter-pos/WaiterPosPanel.tsx:145-146`<br>`ops:features/waiter-pos/WaiterPosPanel.tsx:175-177` | M3-S16 |
| M3-POS-04 | POS | P2 | M3E | Fast search, category and quantity entry; unresolved-order warning always visible with the reason | PARTIAL | Warning can be off screen; disabled Confirm is unexplained (R04I-C-01) | `ops:features/waiter-pos/WaiterPosPanel.tsx:88-92` | M3-E-POS-03, M3-E-POS-05 |
| M3-POS-05 | POS | P1 | M3E | Authorized POS confirmation goes straight to the kitchen under the same rules as guest orders; no overrides | IMPLEMENTED | Shared quotation, acceptance and bill code; OPEN visits only | `api:orders/order-acceptance.service.ts:245-367` | M3-I-POS-04, M3-S01 |
| M3-POS-06 | POS | P1 | M3B | A filled POS cart can never be sent to a visit it was not built for (F-NEW-01, provisional P1) | MISSING | The target falls back to another open table while the cart stays; found by reading, not reproduced | `ops:features/waiter-pos/WaiterPosPanel.tsx:84-86`<br>`ops:features/waiter-pos/WaiterPosPanel.tsx:278-287` | M3-U-POS-07, M3-E-POS-06 |

## V05 Notes and station routing

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-NOTE-01 | Notes | P1 | M3D | Bounded optional notes are normalized the same way for guest and POS | PARTIAL | The approved 240-character limit (D-18) and trim exist; no control or bidi handling | `repo:packages/contracts/src/orders/index.ts:26`<br>`api:menu/menu-quotation.service.ts:312` | M3-U-NOTE-01, M3-I-NOTE-04 |
| M3-NOTE-02 | Notes | P1 | M3E | POS staff can enter notes | MISSING | Contract accepts them; the panel has no field and its line key omits them | `ops:features/waiter-pos/WaiterPosPanel.tsx:103-110` | M3-T04, M3-T05 |
| M3-NOTE-03 | Notes | P1 | M3D | Different notes make different lines and are part of the immutable payload | IMPLEMENTED | Guest cart key includes the note | `gst:features/cart/cartStore.ts:39-42` | M3-T04, M3-I-NOTE-02 |
| M3-NOTE-04 | Notes | P1 | M3D | Notes reach only the assigned station, render as text and never change price | IMPLEMENTED | Task payload is station-scoped; React text rendering | `api:kitchen/kitchen.service.ts:166` | M3-I-NOTE-02, M3-E-NOTE-03, M3-S17, M3-PH06 |
| M3-NOTE-05 | Notes | P2 | M3D | Note fields state that a note is a request, not an allergy guarantee | MISSING | The field says only "Kitchen note (optional)" | `gst:features/menu/DishDetailSheet.tsx:258-270` | M3-E-NOTE-05 |

## V06 Deterministic concurrency

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-ACC-02 | Claim | P1 | M3B | At most one authorized browser per active visit, enforced atomically by the database | PARTIAL | The partial unique index exists and is reusable; no claim path uses it yet | `mig:20261213140000_m2b_sessions_guest_credentials_bill/migration.sql:268-270` | M3-S03, M3-I-ACC-01, M3-PH04 |
| M3-SYNC-05 | Sync | P1 | M3F | Every race has a defined result in both commit orders | PARTIAL | Order against checkout, closure and decisions is serialized on the visit row; expiry from reads is not | `api:orders/orders.service.ts:717-720`<br>`api:orders/order-acceptance.service.ts:209-217` | M3-S07, M3-S10, M3-I-SYNC-03, M3-T07, M3-S20 |
| M3-SYNC-06 | Sync | P2 | M3D | Concurrent orders for the same dishes cannot deadlock | MISSING | Submission takes foreign-key share locks in cart order while confirmation takes FOR UPDATE in id order (F-NEW-04) | `api:menu/menu-quotation.service.ts:101-111`<br>`api:orders/orders.service.ts:558-566`<br>`mig:20261213190000_m2c_ordering_engine/migration.sql:197` | M3-S02 |
| M3-SYNC-07 | Numbering | P1 | M3D | Order display numbers are allocated uniquely by the database; historical numbers are kept | MISSING | Random three digits within a second; a collision aborts the order (R04I-C-02) | `api:orders/order-acceptance.service.ts:32-38` | M3-S12, M3-T11 |

## V07 Idempotency and recovery

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-ACC-04 | Claim | P1 | M3B | A claim whose response is lost can be repeated safely | PARTIAL | Recovery exists for 5 minutes through the bootstrap cookie; a new bootstrap overwrites that cookie | `api:sessions/sessions.service.ts:1179-1237`<br>`api:sessions/sessions.controller.ts:216-222` | M3-I-ACC-02 |
| M3-GST-06 | Guest | P1 | M3D | R04 submission safety is kept: immutable attempt, reconcile, no automatic resend | IMPLEMENTED | Every order becomes an additional order after a claim; in-flight first-order attempts must still settle | `api:orders/orders.service.ts:632-697`<br>`gst:features/cart/orderSubmission.ts` | M3-T06, M3-S11, M3-I-GST-05, M3-PH14, M3-PH15, M3-S18 |
| M3-POS-07 | POS | P1 | M3E | A duplicate POS submission creates one order, also from two tabs | PARTIAL | Server idempotency exists; the browser record has no cross-tab lock, unlike the guest app | `ops:features/waiter-pos/posSubmission.ts:20-26`<br>`ops:features/waiter-pos/WaiterPosPanel.tsx:119-144` | M3-S19 |

## V08 Realtime

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-SYNC-01 | Sync | P1 | M3F | One visit, order engine, kitchen routing, audit and outbox, and bill for guest and POS, with each order showing its source | IMPLEMENTED | Shared persistence path | `api:orders/order-acceptance.service.ts:369-470` | M3-S01, M3-T02 |
| M3-SYNC-02 | Sync | P1 | M3F | Menu availability and price changes reach open guest and POS menus | MISSING | No menu mutation writes an outbox event | `api:menu/menu.service.ts:614-622` | M3-I-SYNC-01, M3-T08 |
| M3-SYNC-03 | Sync | P1 | M3F | Reconnect restores authoritative state and shows no stale protected data | PARTIAL | Clients refetch on events; a guest waiting for a visit has no socket or poll | `gst:features/guest-access/pages/GuestTablePage.tsx:275-290` | M3-S14, M3-S15, M3-T10, M3-PH13, M3-S21 |
| M3-SYNC-04 | Sync | P2 | M3C | Staff screens update when a device is released | MISSING | guest.revoked resolves to no room | `repo:apps/api/src/realtime/realtime.gateway.ts:491-508` | M3-I-SYNC-02, M3-S06 |

## V09 Security

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-ACC-09 | Claim | P1 | M3C | No credential resurrection and no cross-visit access | IMPLEMENTED | Closure revokes credentials and bootstraps; must be re-proved for claims | `api:sessions/sessions.service.ts:1475-1499` | M3-I-SEC-04, M3-S04, M3-PH12 |
| M3-SEC-01 | Security and theme | P1 | M3F | Default deny, role and station scoping hold on every route and room | IMPLEMENTED | Exists; new routes must join the matrix | `repo:apps/api/src/modules/auth/guards/auth.guards.ts:177-195` | M3-I-SEC-01, M3-S17 |
| M3-SEC-02 | Security and theme | P1 | M3B | Claim is protected by bootstrap, CSRF, origin check, rate limit and the secure cookie policy | PARTIAL | Pieces exist; the limiter is shared by every diner behind one address (40 a minute) | `api:sessions/sessions.service.ts:78`<br>`api:sessions/sessions.service.ts:101-137` | M3-I-ACC-04, M3-I-ACC-11 |
| M3-SEC-03 | Security and theme | P2 | M3F | Self sign-out starts no protected request; external revocation still clears the screen | PARTIAL | Mounted views refetch during logout (R04F-A13) | `ops:lib/realtime.ts:68-75`<br>`ops:features/auth/context/AuthContext.tsx:48-55` | M3-E-SEC-02, M3-E-SEC-03, M3-T11 |
| M3-SEC-04 | Claim | P2 | M3B | The copied-QR risk is recorded as accepted and staff can always recover a table | PARTIAL | Risk accepted in the work order; recovery needs the release control | `repo:docs/decisions/G03_GUEST_ACCESS.md:13-14` | M3-I-ACC-11, M3-I-ACC-08 |

## V10 Financial integrity

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-FIN-01 | Sync | P0 | M3D | Guest and POS lines form one bill in integer paise with component half-up tax | IMPLEMENTED | Unchanged; re-proved by an independent oracle | `api:menu/menu-quotation.service.ts:64-79` | M3-I-FIN-01, M3-T12 |
| M3-FIN-02 | Sync | P0 | M3F | One effective payment and one receipt; duplicates replay or are refused | IMPLEMENTED | Row locks, idempotency and partial unique indexes | `api:billing/billing.service.ts:955-1043`<br>`mig:20261215000000_m2e_billing_revisions_payments_receipts/migration.sql:86` | M3-S13, M3-T09, M3-PH16, M3-I-FIN-03 |
| M3-FIN-03 | Sync | P1 | M3F | Cash tender and change, UPI, card, historical unpaid and NO_CHARGE keep their meaning | IMPLEMENTED | Unchanged | `api:billing/billing.service.ts:988-1016`<br>`api:sessions/sessions.service.ts:1424-1435` | M3-I-FIN-02 |

## V11 Migration and regression

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-ACC-08 | Claim | P1 | M3B | Historical provisional credentials are never promoted automatically | MISSING | Rule must be written into the claim transaction and tested | `api:sessions/sessions.service.ts:1036-1050` | M3-I-ACC-05, M3-I-ACC-06 |
| M3-MIG-01 | Migration | P1 | M3D | One additive migration; applied migrations untouched; historical rows unchanged | MISSING | Not written | `repo:apps/api/prisma/schema.prisma:649`<br>`repo:apps/api/prisma/schema.prisma:670` | M3-I-MIG-01, M3-I-MIG-02 |
| M3-MIG-02 | Migration | P1 | M3D | The previous application still works on the new schema, so rollback is possible | MISSING | Not tested | `api:orders/order-acceptance.service.ts:298-303` | M3-I-MIG-03 |
| M3-MIG-03 | Migration | P1 | M3B | The move to direct claim needs zero open visits, checked by a preflight that fails closed | MISSING | No preflight exists | `api:sessions/sessions.service.ts:43-48` | M3-I-MIG-04 |
| M3-REG-01 | Verification | P0 | M3G | M1, M2 and R04 suites pass; admission tests change only to equal or stronger checks | PARTIAL | Listed admission tests encode the old model | `api:sessions/tests/m2b.int.test.ts:176`<br>`api:orders/tests/m2c.int.test.ts:313` | M3-G-REG-01, M3-G-REG-02, M3-G-REG-03 |
| M3-REG-02 | Security and theme | P2 | M3F | Role accents on shared white and ivory surfaces; semantic colours separate; Manager unchanged | MISSING | Approved for M3F as a colour-only change (Q-01). The source has one brick-red accent for every role | `repo:packages/design-tokens/tokens.css:3-15`<br>`ops:workspaces/owner/OwnerWorkspace.tsx:54` | M3-U-THM-01, M3-E-THM-02 |
| M3-REG-03 | Verification | P2 | M3G | The unexplained T3 connection failure RAM-UPG-F01 is re-tested and reported without claiming a cause | MISSING | Failed once, passed nine repeats; cause not established | `repo:tests/e2e/m2g/scenarios/scenarios.ts:249` | M3-G-REG-04 |

## V12 Resources and evidence

| ID | Area | Pri | Milestone | Requirement | Source status | Gap | Evidence | Tests |
|---|---|---|---|---|---|---|---|---|
| M3-RES-01 | Verification | P0 | M3B | Protected databases, files, refs and containers are unchanged by every run | PARTIAL | Authoritative 95-table baseline accepted under D-17; must be repeated around every source-changing milestone | `repo:scripts/verification/m2h/resource-audit.mjs` | M3-G-RES-01 |
| M3-RES-02 | Verification | P1 | M3B | M3 extends the M2 harness; missing, stale or skipped evidence fails the run | PARTIAL | M2 controller is reusable; no M3 registry or controller yet | `repo:scripts/verification/m2h/requirements-registry.mjs` | M3-G-RES-02 |
| M3-MAN-01 | Verification | P1 | M3G | Physical-device checks PH01 to PH16 are run or reported NOT_TESTED, never replaced by desktop results | MISSING | Classification approved (D-12); no check run | `repo:docs/milestones/R04/R04_PHYSICAL_VERIFICATION.md` | M3-PH01 to M3-PH16 |

