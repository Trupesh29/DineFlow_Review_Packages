const f=require('fs');const P=process.argv[2];const W=(n,t)=>f.writeFileSync(`${P}/${n}`,t.trim()+'\n');const q=v=>`"${String(v??'').replaceAll('"','""')}"`;const csv=(n,h,r)=>W(n,[h,...r].map(x=>x.map(q).join(',')).join('\n'));
const reg=JSON.parse(f.readFileSync('F:/DineFlow-Review-Packages/M3A_20261223T093930Z-claude/REQUIREMENTS_REGISTRY.json'));
// ---------- ledger
const L=[
['MF-01','M3-FIN-02; F-NEW-08','A','R1','Two receipts of one restaurant never share a number','Two finalized bills; the number source returns the same value twice, then another','Settle one after the other','Both 201, different numbers, one payment each; number, snapshot and audit agree','Old generator: second settlement fails with 500','3','integration','Test M3-I-FIN-03'],
['MF-02','M3-FIN-02; F-NEW-08','A','R1','The same, at the same moment','First settlement held after its receipt insert, second waits on the same number','Release the first by commit; repeat with rollback','Commit: second takes another number. Rollback: second keeps the number. No deadlock','Look for the number first, then insert','10','integration','New concurrency'],
['MF-03','M3-FIN-02; F-NEW-08','A','R1','A confirmed uncertain payment gets its number the same way','Uncertain UPI payment; forced collision','Resolve as CONFIRMED','200, new number, one receipt','Correct only the settlement path','3','integration','Second caller at line 1961'],
['MF-04','M3-FIN-02','A','R1','No free number means no payment','Source returns taken numbers only','Settle; then repeat with the same key and a working source','503 and no row changed anywhere; the repeat succeeds once','Write the payment outside the transaction','3','integration','Whole-table comparison'],
['MF-05','M3-FIN-02','A','R1','One key, one settlement','Same key twice at once; then other content; then another key','Hold at the visit row until both wait','Both answers 201 with the same receipt; other content 409; other key 409','Today the accepted test asks only that ONE of the two answers is 201','10','integration','Test M3-S13; strengthens m2e line 1067'],
['MF-06','M3-FIN-02','A','R1','Old receipts stay as they are','Receipts stored by frozen M3E','Read, print, reverse and correct them on the new build; and new ones on the old build','Same bytes; both builds read both','Renumber one row','3','integration + two builds','Real frozen build, as in M3E'],
['MF-07','M3-FIN-02','A','R1','The same number is allowed in another restaurant','Two restaurants, forced equal number','Settle both','Both succeed without a second try','Make the number unique for all','3','integration',''],
['MF-08','M3-FIN-03','A','R1','Every way of paying keeps its meaning','Cash with change, UPI, card, historical unpaid, NO_CHARGE, failed, uncertain, reversed','Each once','Tender and change exact; no zero payment; reversed money not counted twice','Change of one paisa','3','integration','Test M3-I-FIN-02'],
['MF-09','M3-SYNC-05','A','R1','Guest order against checkout','Both held at the visit row','Each way round','Order first: PENDING and finalizing blocked. Checkout first: 409, no order','Skip the open check','20','integration','Test M3-S07; today only an unordered race (m2e line 912)'],
['MF-10','M3-SYNC-05','A','R1','Staff order against checkout','As ME-09 of M3E','Each way round','Whole order on the bill, or 409 and nothing','Skip the open check','0','integration','Test M3-S20. Reuse ME-09 (60 races) if orders code is untouched; the file runs in the full suite'],
['MF-11','M3-SYNC-05','A','R1','One decision on an order','Accept against reject, withdraw, expire, and cancel afterwards','Pairs held at the visit row, both ways','One wins, the other 409; no ticket or bill line without acceptance','Unconditional update','20','integration','Test M3-S10; extends release-pending-orders'],
['MF-12','M3-SYNC-05','A','R1','Checkout races on the screens','Guest and waiter pages, cashier begins checkout','Hold the answer of each side','Legal state, right bill, plain message','-','3','browser','Test M3-T07'],
['MF-13','M3-SYNC-01','A','R1','Guest and staff orders form one bill','One of each, both ways','Accept and place','Two orders, two numbers, right stations, sum on the bill, source shown','Total from the request','0','integration + browser','M3-S01 and M3-T02. Reuse ME-20 of M3E; runs in the full suite'],
['MF-14','M3-FIN-02','A','R1','From payment to the next party','Settle, close, clean, new visit at the same code','Whole journey','One payment, one receipt, new visit sees nothing old','-','3','browser','Test M3-T09'],
['MF-15','M3-SYNC-02; CP14-F-01','B','R1','Every stored menu change tells once','Each of the eight menu actions','Do it; then again with a forced rollback','One event each; none after rollback; payload holds station ids only','Send before the commit','3','integration','Test M3-I-SYNC-01'],
['MF-16','M3-SYNC-02','B','R1','Who hears of it','Sockets of each role, both stations, guest, other restaurant, signed-out phone','Price change','Waiter, manager, owner, the station and phones in a visit; no cashier, no other restaurant; no price in the event','Send to every room','3','integration','Extends kitchen-availability checks'],
['MF-17','M3-SYNC-02','B','R2','Moving a dish to another station reaches both','Dish moved','Change station','Old and new station refresh','Only the new station','3','integration',''],
['MF-18','M3-SYNC-02; CP14-F-01','B','R1','A new price reaches open screens and is accepted by hand','Guest cart and staff order open, with quantity and note','Owner changes the price','Both show old and new without reload; nothing sent; quantity and note stay; stored orders and bills unchanged','No event','3','browser','Test M3-T08; screens and acceptance exist'],
['MF-19','M3-SYNC-02','B','R1','A stale order is refused by name','Event held back','Send with the old price; send a sold-out dish','409 or 422 with the dish named; nothing substituted','Accept the old price','3','browser','Test M3-T08; server rule accepted in M3D and M3E'],
['MF-20','M3-SYNC-03','B','R1','Late, repeated or out-of-order events do no harm','Two changes; events delivered in reverse and twice','Deliver','Screen equals a fresh read','Take data from the event','10','integration + browser','Clients only read again; they never use event data'],
['MF-21','M3-SYNC-03','B','R1','After a lost connection the screen is right again','Cut the connection, change menu, order, bill, floor','Reconnect','Every screen equals the server, for guest and each role','No read on reconnect','10','browser','Tests M3-S14, M3-T10'],
['MF-22','M3-SYNC-03','B','R2','A phone waiting for a visit learns that it opened','Page open, no visit','Waiter opens the table','The page offers ordering within a minute, no reload','Today it never asks again','3','browser','Gap named in the registry'],
['MF-23','M3-SYNC-03','B','R1','Answers of the old visit change nothing in the new one','Hold session, orders and bill answers over a turnover','Release them later','Cart, orders and bill of the new visit untouched; no token restored','Drop the epoch check','10','browser','Tests M3-S15, M3-S21; reuse M3B and M3C parts where unchanged'],
['MF-24','M3-SEC-03; R04F-A13','C','R1','Own sign-out starts no protected request','Each workspace, connected and polling','Press Sign out; hold the answer 20 s','After the sign-out request: only the login page’s own question','Frozen build: up to four requests','10','browser, plain HTTP address and secure','Test M3-E-SEC-02'],
['MF-25','M3-SEC-03','C','R1','Revoked elsewhere clears every workspace','Each role on each tab, including owner on Tables, Menu, Stations, Settings','Revoke by API','Login page without touching anything','Frozen build: owner stays on four tabs','3','browser','Test M3-E-SEC-03; finding M3F-N-01'],
['MF-26','M3-SEC-03','C','R1','A sign-out that failed is not shown as done','Request refused before the server; server error; answer lost after revoking','Press Sign out','Work hidden; "not confirmed" with Try again; orders kept until confirmed; lost answer ends as signed out','Frozen build shows the login page while the sign-in still works','10','browser','Finding M3F-N-02'],
['MF-27','M3-SEC-03','C','R1','Signing out again works','After MF-26','Press Try again','204, cookies gone, old cookie refused','Token dropped too early: 403','3','browser + integration','Finding M3F-N-03'],
['MF-28','M3-SEC-03; M3E','C','R1','Sign-out loses no sent order','Confirm pressed: before the record, before sending, after storing','Sign out at each point','Never two orders; an order that may exist stays on record; one that never left is not','Clear the records','20','browser','Critical; builds on ME-13, ME-15, ME-16'],
['MF-29','M3-SEC-03','C','R1','A payment under way ends properly','Settlement held on the server','Sign out; sign in again','Stored once, or not at all; the bill shows which','Repeat with a new key by itself','10','browser',''],
['MF-30','M3-SEC-03; M3E','C','R1','Other tabs, other person','Two tabs; sign out in one; another person signs in; late /auth/me answer','Release late answers','No old name, no old order, no way back with Back','Late answer brings the user back','10','browser','OD-E4 stays as accepted'],
['MF-31','M3-SEC-01','C','R1','Every route says no by itself','All 89 staff, guest and public routes, five roles, nobody, phone, released phone, other restaurant','Call each','The documented status; refused changes write nothing; a route missing from the table fails the test','Remove one permission','3','integration','Test M3-I-SEC-01; list is read from the application'],
['MF-32','M3-SEC-01','C','R1','Stations stay apart','Cooks of two stations','Tasks, notes, menu events, both ways','Nothing of the other station','Send to both','0','integration','Test M3-S17, exists in guest-notes; runs in the full suite'],
['MF-33','M3-I-SYNC-02','C','R2','Release refreshes staff only','As M3C','-','Staff refresh; no phone hears of it','-','0','integration','Reuse guest-revoked-sync; runs in the full suite'],
['MF-34','C06-F-06','D','R3','The words match the state','No phone; phone active; phone expired; after a release; checkout; closed','Read the panel','"No phone yet" only without a phone; the others unchanged; no new button','Use it for expired too','3','unit + browser','Six accepted expectations change their text'],
['MF-35','M3-REG-02; Q-01','D','R3','Role colours, readable','Each role, 390 and 1440 wide','Look and compute','Approved values; text at least 4.5 to 1, focus at least 3 to 1; Manager as today; status colours unchanged','Sage text on sage tint (3.79) fails','3','unit + browser','Tests M3-U-THM-01, M3-E-THM-02'],
['MF-36','M3-REG-02; F-NEW-11','D','R3','No colour name without a value','All styles','Compare used and defined names','None missing (seven today)','Remove one definition','1','unit',''],
['MF-37','all','Final','R1','Four old findings stay closed','R04I-C-01, C-02, C-04, R04F-A13','Together in one run','All hold','-','1','browser','Test M3-T11'],
['MF-38','all','Final','R1','The 17 scenarios together','Registry SYNC-01 to 17','One run','All pass','-','1','M3 gate','Bound to the gate registry'],
['MF-39','M3-FIN-02; M3-FIN-03','Final','R1','Money unchanged','T1 to T8 unmodified, fresh copies','Recompute from the databases','The accepted amounts, exact','One paisa','1','author and independent','Mandatory: settlement code changes'],
['MF-40','all','Final','R1','Nothing else changed','Before and after','Compare Git, databases, Docker, packages','Same; own resources gone','Planted leftover','1','author and independent',''],
];
csv('ACCEPTANCE_LEDGER.csv',['id','requirement','group','risk','invariant','setup','action_or_barrier','expected','negative_control','repeats','lane','reuse_or_basis','status'],L.map(r=>[...r,'NOT_RUN']));
const ids=k=>L.filter(r=>r[1].includes(k)).map(r=>r[0]).join('; ');
// ---------- requirements
const now={
'M3-SYNC-01':['Shared path exists; proven by M3D and ME-20 of M3E. No gap found','Verify only','A','OD-M3F-01'],
'M3-SYNC-02':['PARTIAL. Availability tells since M3D (menu.service.ts:633-711). Create, price, variant, option and category changes do not (134, 180, 254, 314, 420, 480, 542). updateItem can also change availability silently. Screens already understand every menu.* event','Implement on the server','B','OD-M3F-02'],
'M3-SYNC-03':['PARTIAL. Reconnect reads everything again. A phone waiting for a visit never asks again (GuestTablePage.tsx:118-123)','Small client change, then verify','B','OD-M3F-01'],
'M3-SYNC-05':['Expiry guard done in M3B (F-NEW-07). Barrier tests for guest order against checkout are missing','Tests only, unless one fails','A','OD-M3F-01'],
'M3-SEC-01':['Guards exist. No test covers every route; the source has 89','Test only, unless one fails','C','OD-M3F-01'],
'M3-SEC-03':['Open. Plus three new findings: M3F-N-01, N-02, N-03','Implement in the operations app','C','OD-M3F-03; OD-M3F-04'],
'M3-FIN-02':['One payment and one receipt are enforced. F-NEW-08 is open in two places (billing.service.ts:1271, 1961)','Implement, no migration','A','OD-M3F-05'],
'M3-FIN-03':['Implemented','Verify only','A','OD-M3F-01'],
'M3-REG-02':['MISSING. One accent for every role. Seven colour names have no value; the registry knew two','Implement, colour only','D','OD-M3F-06']};
const rows=reg.requirements.filter(r=>r.milestone==='M3F').map((r)=>{const i=reg.requirements.indexOf(r);const n=now[r.id];return[r.id,r.title,`${r.priority}; mandatory ${r.mandatory}`,`REQUIREMENTS_REGISTRY.json requirements[${i}]`,'none defined in the registry',r.expectedOutcomes.join(' | '),(r.dependsOn.join('; ')||'none'),n[0],n[1],n[2],ids(r.id),n[3]]});
const extra=[
['R04F-A13','Staff sign-out triggers bounded 401 requests from still-mounted views','P3','docs/milestones/R04/M3_FOLLOWUP_REGISTER.md:76-104','','See M3-SEC-03','','Open','Part of M3-SEC-03','C',ids('R04F-A13'),'OD-M3F-03'],
['F-NEW-08','Receipt numbers are random, with no retry on a collision','P3','M3A_D16_FINDINGS_FOR_APPROVAL.md:13','','See M3-FIN-02','','Open','Part of M3-FIN-02','A',ids('F-NEW-08'),'OD-M3F-05'],
['C06-F-06','Floor label "Not yet verified" to "No phone yet" scheduled for M3F','P4, owner-accepted','M3C_FINAL_FREEZE FINDINGS_AND_DECISIONS.md:12','','None in the registry; MF-34 proposed','','Open','One line','D',ids('C06-F-06'),'OD-M3F-07'],
['CP14-F-01','Price changes send no live event','P3','M3E_CP14 FINDINGS_AND_DECISIONS.md','','See M3-SYNC-02','','Open. It is the rest of F-NEW-06, already mandatory in M3-SYNC-02','Implement in M3F, no scope change','B',ids('CP14-F-01'),'OD-M3F-02'],
['F-NEW-06','Menu and availability changes send no live event','P3','M3A_D16_FINDINGS_FOR_APPROVAL.md:11','','See M3-SYNC-02','','Half closed in M3D','Closes with M3-SYNC-02','B',ids('M3-SYNC-02'),''],
['F-NEW-11','Two theme tokens are used but not defined','P3','M3A_D16_FINDINGS_FOR_APPROVAL.md:16','','See M3-REG-02','','Open; seven names today','Part of M3-REG-02','D',ids('F-NEW-11'),'OD-M3F-06'],
['F-NEW-07','An order expired by a read can be overwritten as accepted','P2','M3A_REQUIREMENTS_AND_TEST_DELTA.json','','M3-I-SYNC-03','','Closed in M3B; M3-S10 stays in M3F','None','','MF-11','']];
csv('REQUIREMENTS_RECONCILIATION.csv',['id','exact_wording','priority','source','registry_checkpoint','acceptance_wording','depends_on','current_behaviour','disposition','proposed_group','checks','owner_decision'],[...rows,...extra]);
// ---------- documents
W('EXECUTIVE_RESULT.md',`
# M3F: source analysis and blueprint

**M3F SOURCE ANALYSIS AND ARCHITECTURE BLUEPRINT COMPLETE — READY FOR INDEPENDENT BLUEPRINT REVIEW — NO IMPLEMENTATION AUTHORIZED**

Base: \`29a2615\`, read only. Nothing was run against a database; every proposed check is NOT_RUN.

## What M3F really is

The registry holds **nine requirements** for M3F, not only the four topics of the order: M3-SYNC-01, 02, 03, 05; M3-SEC-01, 03; M3-FIN-02, 03; M3-REG-02. It defines **no checkpoint numbers**. This blueprint uses four working groups, A to D; you give the numbers.

| Topic | Answer |
|---|---|
| Receipt numbers | Keep the format, try again on a collision. **No migration, no sequence** |
| Live prices | **Already mandatory in M3F** (M3-SYNC-02). Only the server side is missing |
| Sign-out | Take the workspace off the screen first, then sign out. And do not claim success when it failed |
| Floor text | One line; the state really means "no phone" |
| Role colours | Mandatory in the registry (Q-01), missing in the order. Needs your confirmation |

## New findings

| Id | Rank | Finding |
|---|---|---|
| M3F-N-02 | **P2** | If the sign-out request fails, the screen still shows the login page, but the sign-in on the server and its cookie keep working. On a shared tablet the next reload opens the workspace again |
| M3F-N-01 | **P2** | An owner signed out from elsewhere is told only while the Billing tab is open. (A manager is always on Billing.) On Tables, Menu, Stations and Settings the page stays |
| M3F-N-03 | P3 | After a failed sign-out the security token is dropped, so a second attempt would be refused |
| M3F-N-04 | P3 | An accepted payment test asks only that one of two equal requests succeeds. The registry asks that both get the same receipt. The source looks right; the test is weak |
| M3F-N-05 | P3 | Seven colour names are used without a value, not two |
| M3F-N-06 | P4 | The date in a receipt number is UTC. Between midnight and 5:30 in India it shows the day before |

N-01 to N-03 come from reading; they were not reproduced.

## Size

40 checks proposed, no migration, no contract or dependency change. Risk R1 for A, B and C; R3 for D. Seven decisions are waiting for you: \`OWNER_DECISION_HANDOFF.md\`.
`);
W('SOURCE_AND_DEPENDENCY_MAP.md',`
# Source and dependencies (commit 29a2615)

## A. Receipts and races

| What | Where |
|---|---|
| Number: \`RCP-\`, UTC date, 24 random bits | \`apps/api/src/modules/billing/billing.service.ts:59-63\` |
| Callers | \`settleBill\` 912, number at 1271; \`resolveUncertainty\` 1886, number at 1961 |
| The number is also stored in | Receipt snapshot (1276, 1966), audit entry (1346, 2055), saved answer of the request key |
| Uniqueness | Restaurant and number; one receipt for each payment (\`schema.prisma:918-930\`, M2E migration 114-116) |
| One effective payment for each bill | M2E migration, line 86 |
| Readers | Bill list and detail (358, 424, 489, 531), \`getReceipt\` 1433, cashier list and print card, guest bill |
| Request key | \`common/idempotency/find-idempotency-record.ts\`: takes a database lock **before** any row lock |
| Unknown database error | \`common/filters/http-exception.filter.ts\`: 500 INTERNAL_ERROR |
| Permission | \`billing:settle\`; historical bills \`billing:settle_historical\` |

**Order of locks when paying:** request key, visit, bill, then payment, receipt, bill update, audit, event, saved answer.

## B. Menu events

| What | Where |
|---|---|
| Eight menu actions | \`menu.service.ts\`: 134, 180, 254, 314, 420, 480, 542, 633. Only 633 stores an event |
| Rooms for \`menu.*\` | \`realtime.gateway.ts\`: stations named in the event, waiter, manager, owner; phones of open visits added at delivery |
| Delivery | Stored with the change, sent after commit, looked for every 250 ms |
| Operations screens | \`lib/realtime.ts\`: \`menu.*\` reads kitchen, staff and admin menus and the staff price question again |
| Guest screens | \`lib/realtime.ts\`: \`menu.*\` reads menu and price question again |
| Accepting a new price | Guest \`CartDrawer.tsx:79-90\`; staff \`WaiterPosPanel.tsx\` (PF-01, M3E) |
| Phone without a visit | Menu every 60 s; **the table itself never again** (\`GuestTablePage.tsx:118-123\`) |

## C. Sign-out

| What | Where |
|---|---|
| Client | \`AuthContext.tsx:49-57\`; button in \`WorkspaceShellFrame.tsx\` and \`ForbiddenPage.tsx\` |
| Server | \`auth.service.ts\` \`logout\`: revoke, tell the sockets, audit entry, answer |
| Reaction to being revoked | \`lib/realtime.ts\` \`onRevoked\`: removes and re-reads while the screen is still there |
| Where the connection exists | Cashier, kitchen, waiter always; **owner only on the Billing tab** (\`OwnerWorkspace.tsx:28\`) |
| Security token | \`api-client.ts\` \`logoutStaff\`: dropped even when the request failed |
| Staff orders | \`posCarts.ts\`: \`claimPosCarts\` 103, \`releasePosCarts\` 118, \`assertOwner\` 134. \`posSubmission.ts\`: \`beginSubmission\` 74, \`endSubmission\` 123 |
| Affected queries and mutations | 22 queries, 41 mutations in the operations app |
| Routes | 89 handlers in the API |

## D. Words and colours

| What | Where |
|---|---|
| Label | \`WaiterFloorPanel.tsx:13\`, shown at 440 |
| State | \`sessions.service.ts:341-375\` |
| Colours | \`packages/design-tokens/tokens.css\`; white text fixed in \`packages/ui/src/primitives/Button.tsx\` |

The registry lists no dependency between the nine requirements. In the source, B and C both touch \`apps/operations/src/lib/realtime.ts\`, so they go one after the other.
`);
W('RECEIPT_NUMBERING_ARCHITECTURE.md',`
# Receipt numbers (F-NEW-08)

## What the number is

**A display number, unique within a restaurant.** Every receipt carries a "demonstration, not fiscal" notice, and the product requirements say that a demo receipt is not a legal invoice (\`PRD.md\` B04). Nothing asks for a sequence without gaps. No claim about tax law is made here.

## The defect

16.7 million values a day. With 100 receipts a day the chance of two equal ones is about 0.03 % for that day. The database refuses the second, the whole payment rolls back, and the cashier sees "An unexpected error occurred." No money record is lost; repeating works.

## Choices

| | Change | For | Against |
|---|---|---|---|
| **1. Try again (recommended)** | Two callers use one helper | Exactly what M3A approved; old numbers and both builds fit; no migration | Numbers stay without order |
| 2. More random characters | One line | Smallest | Rarer, not impossible; the required test cannot pass |
| 3. Database sequence | Migration, rights, start-up checks | Readable, ordered | Repeats the open Q01 duty and a second cutover step, for no requirement |
| 4. Counter for each restaurant | New row and lock | Ordered for each restaurant | Every payment waits for every other; new deadlock order |

The order-number sequence of M3D is not reused: it numbers orders, and sharing it would make gaps in both.

## Design of choice 1

1. New file \`billing/receipt-number.ts\`: makes a number and stores the receipt.
2. The insert says "do nothing if this number exists in this restaurant" and reports whether it was stored. **A plain retry after an error is not possible:** PostgreSQL ends the whole transaction at the first failed statement.
3. Not stored: new number, new snapshot, again. At most five times.
4. Five times taken: \`503 RECEIPT_NUMBER_UNAVAILABLE\`, everything rolls back, the same key may be used again.
5. Audit entry, snapshot and answer use the number that was really stored.

The insert must name the pair restaurant and number as the only accepted conflict. A second receipt for the same payment must stay an error.

## Why it holds

- **At the same moment:** the second insert waits for the first transaction. After a commit it tries another number; after a rollback it keeps its own. The first never waits for the second, because the receipt is the last thing two different bills can share. So no cycle.
- **Repeat with the same key:** the key lock comes first; the stored answer returns the first receipt.
- **Restart, several processes:** nothing is kept in memory.
- **Old and new version side by side:** same format, same rule in the database. Going back needs nothing.
- **Length:** 19 characters, as today. No overflow.
- **Gaps and order:** no meaning, as today.

Money arithmetic, tax rounding, tender, change, status and events do not change. Because the paying code changes, **T1 to T8 are mandatory** for author and independent review.

## Seen, not proposed

The date in the number is the UTC date (M3F-N-06). Changing it is not required and would need your decision on the business day.
`);
W('LOGOUT_AND_ACCOUNT_LIFECYCLE.md',`
# Sign-out (R04F-A13, M3-SEC-03)

## Today

1. Request leaves. 2. Server revokes and tells the socket. 3. The page removes its data **while the screens are still there**, so each asks again and gets 401. 4. The answer arrives. 5. Unsent orders and data are cleared, login page.

R04 measured two to four such requests. No data leaked. New from reading: a **failed** request ends the same way as a good one (M3F-N-02).

## Proposed order

1. **Mark "signing out".** The route guard shows "Signing out…" instead of the workspace. All screens, timers and the connection end at once, in one place; the 22 queries need no change.
2. Cancel open reads, also \`/auth/me\`, so a late answer cannot bring the person back.
3. From now on the operations client sends nothing but the sign-out and \`/auth/me\`. A request stopped here **certainly never left**.
4. Send the sign-out.
5. **Confirmed:** clear unsent orders in all tabs, clear data and token, login page.
6. **Not confirmed:** ask \`/auth/me\`.
   - 401: it did work. As step 5.
   - 200: still signed in. Say so, offer "Try again" and "Back to work".
   - No answer: stay on a page without any work on it. "Sign-out is not confirmed. This device may still be signed in." Try again.

The token is dropped only in step 5.

## What must not be lost

| Moment of sign-out | Result |
|---|---|
| Confirm pressed, record not written | Nothing sent; order cleared with the rest after step 5 |
| Record written, request stopped by step 3 | It never left, so the record ends. Only for a first try, never for a repeat |
| Request on its way | Record stays, for the same person's next sign-in |
| Payment on its way | The server stores all or nothing; the bill shows it |
| Browser offline | Step 6, no answer |
| Sign-out failed | Unsent orders stay until it is confirmed (refines OD-E4) |

No automatic repeat, no other person's records, no change to the 401 rule of M3E.

## Revoked from elsewhere

Stays as it is for this page, with one correction: the owner workspace keeps its connection on every tab, not only on Billing (M3F-N-01).

## Files

\`AuthContext.tsx\`, \`ProtectedRoute.tsx\`, \`lib/api.ts\` (a subclass there; the shared client stays), \`lib/realtime.ts\`, \`OwnerWorkspace.tsx\`, and in \`WaiterPosPanel.tsx\` the difference between "never left" and "no answer". The server does not change.

**Limit:** a person who loses the network can walk away from a page that says "not confirmed". The server cannot be told without a network; the sign-in then ends by its own time.
`);
W('FLOOR_TERMINOLOGY_REVIEW.md',`
# Floor text (C06-F-06)

**The state means: no phone holds the table.** It is not a pending check; that way of admission was retired in M3B and M3C.

| State | When | Words |
|---|---|---|
| NONE | No phone claimed yet, or the last one was released | "Not yet verified" → **"No phone yet"** |
| APPROVED | A phone may order | "Ordering phone active", unchanged |
| EXPIRED | Its time is over, it still blocks the table | "Phone expired, waiting for release", unchanged |
| PROVISIONAL | Old way of admission; only test code can still make one | Shown as the raw word; no change proposed |
| Closed visit | No visit, no line | Unchanged |

After a release "yet" is slightly off, but the meaning is right and you approved these words. "No phone" would fit both.

**Change:** \`WaiterFloorPanel.tsx:13\`, one line. One screen, seen by waiter, manager and owner on the waiter page. No button, status, API field or permission depends on it.

**Tests that expect the old words, six places:** \`ReleasePhoneForm.test.tsx:84\`; \`release-phone.spec.ts:179, 187\`; \`staff-sync.spec.ts:130, 175, 193\`. Only the words change; what they prove stays.

Risk **R3**, copy only.
`);
W('PRICE_SYNC_SCOPE_REVIEW.md',`
# Live prices (CP14-F-01)

**Recommendation: B, in M3F. This is not extra scope.** M3-SYNC-02 is mandatory, P1, assigned to M3F, and says "availability **and price** changes reach open guest and POS menus". CP14-F-01 is the open half of F-NEW-06.

The report was right: \`updateItem\` stores the new price and an audit entry, but no event. Six other menu actions do the same.

| | A. Leave it, defer | **B. Seven more events** | C. Send menu data in events |
|---|---|---|---|
| Meets the registry | No; M3G only verifies, so the requirement would need your amendment | Yes | Yes |
| Change | None | One call in seven transactions | New contract, versions, merging |
| Second truth about prices | No | No: the event says only "read again" | Yes |

## Design of B

- In the same transaction as the change, as availability does today: rolled back means no event.
- Names: \`menu.item.updated\`, \`menu.category.updated\`. The accepted \`menu.item.availability_updated\` stays. The M3A sketch said \`menu.updated\`; the prefix \`menu.\` is what the screens listen to.
- Content: station ids only, for routing. No price, no name.
- A dish that moves names both stations. A category change names the stations of its dishes.
- **Server only.** Both apps already react to every \`menu.*\` event.

## What happens on the screens

Guest and staff see old and new price and accept by hand; quantity and note stay. Stored orders and bills keep their price. A missed event is repaired on reconnect, and the server still refuses an old price in any case.

**Load:** each change makes every phone in a visit read the menu once. Fine for this restaurant; many changes in a row belong to the M3G load test.

**Not included:** tax changes and switching a station off. They are not menu actions; the server checks both when ordering.
`);
W('IMPLEMENTATION_BLUEPRINT.md',`
# Implementation blueprint

Working groups. **The registry has no checkpoint numbers for M3F; please assign them.** Each group ends with its own author gate and sealed package; the next starts only after PASS.

## A. Payments and races (R1)

- **Requirements:** M3-FIN-02 with F-NEW-08, M3-FIN-03, M3-SYNC-05, M3-SYNC-01.
- **Confirmed files:** \`billing/billing.service.ts\` (two callers), new \`billing/receipt-number.ts\`. Tests: new \`billing/tests/receipt-number.int.test.ts\`, an order race file, stronger check in \`m2e.int.test.ts\`, list in \`apps/api/package.json\`, gate registry.
- **Red first:** MF-01, 02, 03 fail with 500 today.
- **Checks:** MF-01 to MF-14. **Not included:** format, date, sequence, arithmetic.
- **Stop:** any need for a migration; any changed paisa.

## B. Live menu and recovery (R1)

- **Requirements:** M3-SYNC-02 with CP14-F-01, M3-SYNC-03.
- **Confirmed:** \`menu/menu.service.ts\` (seven actions), \`GuestTablePage.tsx\` (ask for the table again while no visit is open). **Likely none:** gateway, both \`realtime.ts\`.
- **Red first:** MF-15, 18, 22 fail today.
- **Checks:** MF-15 to MF-23. **Not included:** prices in events, tax events.
- **Stop:** an event that needs a contract change.

## C. Sign-out and access (R1)

- **Requirements:** M3-SEC-03 with R04F-A13, M3-SEC-01.
- **Files:** see \`LOGOUT_AND_ACCOUNT_LIFECYCLE.md\`. New test: route table read from the application itself.
- **Red first:** MF-24, 25, 26 fail today.
- **Checks:** MF-24 to MF-33. **Not included:** server sign-out, cookies, hosting items.
- **Stop:** an order that could be sent twice or lost; a route that answers wrongly (report first).

## D. Words and colours (R3)

- **Requirements:** C06-F-06, M3-REG-02 with F-NEW-11.
- **Files:** \`WaiterFloorPanel.tsx\`, \`tokens.css\`, \`Button.tsx\` (text colour from a token, default white), \`WorkspaceShellFrame.tsx\` (role mark from the signed-in person), brand-coloured text where a role needs dark text.
- **Contrast, computed:** sage text on its own tint is 3.79 and fails; peach as text on white is 1.30 and fails. So fill colour and text colour must be two names. The approved values stay.
- **Checks:** MF-34 to MF-36. **Not included:** layout, type, spacing, guest colours.

## Final author run

Fresh copy of base plus candidate: full API suite, all units, whole M3 gate, M2 browser files, T1 to T8 with independent sums and the one-paisa control, old and new build side by side, reconciliation. MF-37 to MF-40.

**Browser runs:** sign-out on the plain HTTP address and on a secure one; the rest on one. Firefox, Safari and tablets stay untested.

## Reused

| Evidence | Why it holds |
|---|---|
| G0 two-tab protocol of M3E | Not touched; MF-28 tests its edge with sign-out again |
| ME-09, ME-20 races | Orders code not touched; the files run in the full suite anyway |
| M3C release events, M3D station rights | Same |

## Time

| Part | Estimate for me |
|---|---|
| A | 20 to 30 min |
| B | 15 to 25 min |
| C | 25 to 40 min |
| D | 10 to 20 min |
| Final run and sealing | 35 to 45 min |

Together about 1¾ to 2¾ hours. Basis: M3E, three checkpoints with 36 rows, took about 95 minutes; its gate alone about 20. Critical path: A, B, C, D, final. The independent review is not included.

**Resources:** one own PostgreSQL server at a time, two light browser lanes, about 1 GB of disk. Free memory now is 1.7 GB, below the preferred 2 GB; that was enough for M3E with heavy steps one after another.
`);
W('OWNER_DECISION_HANDOFF.md',`
# Decisions for you

| Id | Question | Options | Recommendation | If not |
|---|---|---|---|---|
| **OD-M3F-01** | Scope and numbering | (a) All nine registry requirements in groups A to D, one session. (b) Only the four topics of the order | **(a)**, with checkpoint numbers from you | (b) leaves five mandatory requirements open; the M3 freeze would need your amendment |
| **OD-M3F-02** | Live prices | A defer, B events, C data in events | **B** in M3F | A needs a changed registry, since M3G only verifies |
| **OD-M3F-03** | Sign-out that is not confirmed | (a) Hide the work, say so, try again. (b) As today: login page. (c) Stay in the workspace with a message | **(a)** | (b) looks signed out but is not |
| **OD-M3F-04** | Sign-out while an order or payment is on its way | (a) At once; unanswered orders stay on record. (b) Wait. (c) Ask first | **(a)** | (b) can hang without a network |
| **OD-M3F-05** | Receipt number | (1) Try again. (2) More characters. (3) Sequence. (4) Counter | **(1)**: same format, unique for each restaurant, gaps and order without meaning, no migration; UTC date stays | (3) adds a migration and a second Q01 duty |
| **OD-M3F-06** | Role colours (Q-01) | (a) In M3F, colour only, with separate text colour. (b) Move to a later milestone | **(a)**: approved and mandatory. Your order says "no redesign"; this is colour only | (b) needs a changed registry |
| **OD-M3F-07** | Floor words | "No phone yet" or "No phone" | **"No phone yet"**, as approved | |

Also to confirm: the M3A plan put the full M1 and M2 gates into M3F as well. All later freezes and your order put them in **M3G**. This blueprint follows the later decision.

## Text for approval

> I approve OD-M3F-01 (a), 02 B, 03 (a), 04 (a), 05 (1), 06 (a), 07 "No phone yet". The full M1 and M2 gates stay in M3G. Checkpoint numbers for A, B, C and D are: ____.

**No unresolved technical blocker.** Implementation must not start without OD-M3F-01 to 06.
`);
W('RISK_AND_SCOPE.md',`
# Risk and scope

| Risk | Rank | Answer |
|---|---|---|
| A retry inside a failed transaction would lose the payment | R1 | Conflict-free insert, forced collisions, whole-table comparison |
| Sign-out drops or repeats an order | R1 | MF-28, twenty runs at three moments |
| A stopped request is mistaken for an unanswered one, or the reverse | R1 | Two different errors; only a first try may end the record |
| Failed sign-out looks successful | R1 | MF-26, MF-27 |
| Many menu changes flood phones | R2 | One read for each change; load test in M3G |
| Role colours hide a status or the focus | R3 | Computed contrast; status always with words or icon |

**Outside M3F:** migrations, contracts, dependencies, server sign-out, receipt format, hosting, cutover, load, full M1 and M2 gates.

**Limits of this analysis:** everything comes from reading. N-01 to N-03 were not reproduced. No database was opened, so the 95 tables and the sequence count are **NOT_RUN** here; they were last checked in the M3E freeze.

The Software Engineering Intelligence skill is not installed. The protocol of the order was followed directly.
`);
W('INHERITED_OBLIGATIONS.md',`
# Inherited obligations, unchanged

| Where | What |
|---|---|
| **M3F** | R04F-A13, F-NEW-08, C06-F-06, CP14-F-01, F-NEW-06 (rest), F-NEW-11; nine registry requirements |
| **M3G** | M3-REG-01: full M1, M2 and R04 suites. M3-REG-03: RAM-UPG-F01 with M3-G-REG-04. M3-MAN-01: PH01 to PH16 on real devices, PH12 included. M3-T12. Load, response times, minute reading by phones. D-C02. C06-F-03 |
| **M3H** | No row in the registry. The M3A plan asks for an independent rerun and freeze review that says who reviewed and whether they also wrote the code |
| **M4** | G05-REQ-11 |
| **Real cutover, CP03-F-03** | Separate approval; stop everything first; schema, constraint and migration checks; Q01: the sequence exists, its settings, rights and position, no silent repair. CP12-L-01: old M3D pages must be **made** to go away; asking for a reload is not enough |
| **Hosting, G03 and hosting G06** | CP12-F-03: other screens need \`crypto.randomUUID\`. CP12-F-04: secure-only cookies. Two-tab orders on plain HTTP do not make the whole app ready for it |
| **Any later clean-up** | CP12-L-02: keep request keys of open visits |
| **P4** | C08-F-01, C09-F-01. Accepted as they are: C07-F-03, C06-F-04, C06-F-05 |

Hosting G06 is not the historical G06 on direct claim.

**Must stay true:** permanent table codes; one ordering phone; staff confirm before the kitchen; stations see only their own; notes from staff never reach guests; new prices are accepted by hand; the cashier settles; paid does not mean the table is free; one order for each intention across tabs.

Tested so far only in Chromium and Edge. Firefox, Safari and tablets: not tested.
`);
const pk=JSON.parse(f.readFileSync(`${P}/evidence/packages.json`));
W('EVIDENCE_INTEGRITY_REVIEW.md',`
# Integrity of the earlier evidence

Read only, fresh today. **${pk.sum.packages} packages, ${pk.sum.entries} entries, ${pk.sum.entries-pk.sum.mismatch} exact.** ${pk.sum.missing} missing, ${pk.sum.duplicates} duplicates, ${pk.sum.escapes} paths outside their package. No new difference.

| Known incident | Result |
|---|---|
| M3C_FINAL_FREEZE, \`RESOURCE_RECONCILIATION.md\` | 9 lines with four extra blanks; without them the recorded hash returns |
| M3D_COMBINED_INDEPENDENT, \`EXECUTIVE_RESULT.md\` | 29 lines, the same |

Both files were left as found. The rebuild happened in memory.

| Package | Entries | Index SHA-256 |
|---|---|---|
${pk.out.filter(o=>/^M3E/.test(o.package)).map(o=>`| ${o.package} | ${o.entries} | \`${o.indexSha256}\` |`).join('\n')}

All values equal those in the order. Every package: \`evidence/packages.json\`.

The candidate fingerprint \`7bdbaefb…\` belongs to the M3E files before the commit; it is not the commit. The freeze record states 24 of 24 files equal without line endings and 14 of 24 byte for byte. That record was read, not repeated.

R04 folders are living logs without this kind of index; they were read, not checked.
`);
