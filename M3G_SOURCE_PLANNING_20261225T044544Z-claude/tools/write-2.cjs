const f = require('fs'); const P = process.argv[2]; const w = (n, t) => f.writeFileSync(`${P}/${n}`, t.trim() + '\n');
const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
const csv = (n, head, rows) => { for (const r of rows) if (r.length !== head.length) throw new Error(`${n}: ${r[0]} ${r.length}/${head.length}`); w(n, [head, ...rows].map((r) => r.map(q).join(',')).join('\n')); };

w('FULL_M1_M2_GATE_ARCHITECTURE.md', `
# The M1, M2 and M3 gates

Everything here is read from the scripts. Nothing was run.

## What each gate is

**M1:** \`pnpm verify:m1\`

| Stage | What | Touches |
|---|---|---|
| 1 | Versions, OpenSSL 3, \`docker compose up\`, server identity, seven free ports | Shared containers |
| 2 | Clean install and build in Node 24.24.0 Alpine | npm registry, own container |
| 3 | Harness tests, build, types, lint, units, all integration tests | Own database on port 5435 |
| 4 | Migrate, seed, three refused seeds, restart, 503 without a database | Own database on 5435 |
| 5 and 6 | Browser through nginx on HTTP and HTTPS; login limits with two clients | Own database on 5435; ports 3000, 5174, 5175, 8080, 8443 |
| 7 | The old M1A trial: units, integration, browser, restart | Own database on **5433** |

**M2:** \`pnpm verify:m2 --profile full\`

| Stage | What | Touches |
|---|---|---|
| preflight | Disk, eight tags, fingerprint of four protected databases | Reads protected databases |
| m2_unit_and_negative_controls | Harness tests | Own databases on 5435 |
| **m1_foundation_complete** | **The whole M1 gate** | As above |
| altorder_integration | Nine integration files in reverse order | 5435 |
| m2g_concurrent_master | T12: eight tables at once, with the ledger | 5435, platform network, own API container |
| m2g_responsive_and_a11y | Widths of six roles | same |
| m2f_upgrade | Old data moved to the newest schema | 5435 |
| m2d, m2e, m2f browser | Three journeys | 5435, ports 3000 and 8080 |
| m2g_isolated_scenarios | T1 to T8, each alone | 5435, platform network |
| post_run_reconciliation | Everything compared with the preflight | Reads protected databases |

**M3:** \`node scripts/verification/m3/verify-m3b.mjs\`: nine suites. In the last author run 647 checks, 19 minutes.

## Five facts that decide the plan

1. **One full M2 run contains one full M1 run.** M2 demands that all six M1 stages passed. One run therefore proves M3-G-REG-01, M3-G-REG-02 and M3-T12 together.
2. **M2 fails in a clean copy.** At the end it hashes 120 history files that are not in Git. Without them it stops with an error after about half an hour. They must be copied into the copy first, checked by hash.
3. **M2G tests the commit, not the files on disk.** It builds the API with \`git archive\` from HEAD. A run on uncommitted changes would test the old API and still pass. The gate must run on a clean commit. If M3G ever changes the product, that means a commit inside the throw-away copy.
4. **Nothing old can be reused.** Since M2, nearly every folder on the gate's own reuse list has changed. Use the profile \`full\`, which never reuses. In all earlier runs I found, \`m2f_upgrade\` was reused; it would run fresh for the first time since 17 December, now with the M3D migration in it. **Highest chance of a surprise.**
5. **Three M1 browser files and the M2G master and widths files have no recorded run on M3 code** in the M3 packages: \`responsive-m1d\`, \`foundation\`, \`https-m1fc\`, \`m2g-master\`, \`m2g-responsive\`.

## Isolation: an adapter outside the repository

The gates name the shared servers directly, and running them there is not allowed. My M3 tools already send connections and \`docker exec\` calls of the integration tests to an own server. That must be extended. **Not one line of a gate or test changes.**

| # | What the gates do | What the adapter does |
|---|---|---|
| 1 | Connect to 127.0.0.1:5435 | Own test server |
| 2 | Connect to 127.0.0.1:5433 (M1 stage 7) | Second own server |
| 3 | \`docker exec\` on a shared container, as a list | Own container, only for names a run may create |
| 4 | The same as one text line (M1 stages 1 and 4) | Same; today refused, so new work |
| 5 | \`docker compose up -d --wait\` | Not passed on. Answers after a read-only look that the servers exist |
| 6 | \`docker inspect\` and \`docker stats\` on the test container | Own container; network name in the answer translated |
| 7 | \`docker network connect dineflow-platform_default\` | Own network, where the own server also answers to \`dineflow-postgres-test\` |
| 8 | Fingerprint of protected databases | Real databases, forced read-only |
| 9 | Prisma's own database program | Address changed in its environment |
| 10 | M2G test site opened on every network address | Opened on 127.0.0.1 only |
| 11 | Anything else on a name that is not of this run | Refused, run stops |

**Proof before the first gate (MG-41):** identity numbers of all five servers; four refused writing sessions; three refused Docker commands; one test for each row above. The check looks at the database server's own identity number, not at names or ports.

**If the adapter cannot do a row,** I stop and show you the smallest change to the harness, with the same assertions. I do not change it on my own.

## Preparing the copy

1. Clone at \`74c0753\`, with tags. No changes.
2. Copy the 120 history files, check their hashes.
3. Install offline: main workspace, and separately \`engineering/spikes/m1a\`.
4. Own cache folder; the images \`postgres\`, \`nginx:alpine\` and \`node:24.24.0-alpine\` must be there.
5. Free ports, free memory, quiet computer.

M1 stage 2 and M2G ask the npm registry for pnpm and for missing packages. That is part of the original gate and needs internet.

## Old failures, and how each would be noticed now

| Failure in M2 | Final state | Guard in M3G |
|---|---|---|
| M1 sign-in timeouts of 49 to 61 s | Passed later in a quiet environment. Slow computer, not the API | Quiet check before; memory and processor log during |
| 504 through Docker's host gateway | Mechanism known; M2G moved into containers. M1 and M2D to M2F still use the host gateway | A 504 is a failure, with its proxy line kept |
| Waiter screen showed old data at times | Tests wait for the view they act on | No retry; first failure kept |
| Missing report folder, empty console lists | Report contract in the harness | MG-43 |
| Exit 0 after failed cleanup | Corrected in \`run-int-tests.mjs\` | NG-06 |
| History of M1 auth timeout, IND-01 | Low memory | MG-37 |

**When something fails:** keep the run, name it product, harness, environment or evidence. Rerun only that stage for a diagnosis. A passing gate is always one complete run. No timeout is raised.

## Times from earlier runs

| | Minutes |
|---|---|
| M2 with M1 inside, seven passing runs on R04 code | 21 to 25 |
| Same on M3 code, with 27 instead of about 12 integration files (my estimate) | 28 to 35 |
| M3 gate, author run | 19 |`);

w('POLLING_AND_RESOURCE_MAP.md', `
# Polling, events and limits

From the source. Numbers with "estimate" are calculations, not measurements.

## Polling

| Who and when | Asks for | Every | Requests a minute |
|---|---|---|---|
| Phone, table not opened yet | Table | 20 s | 3 |
| same | Menu | 60 s | 1 |
| Phone, visit open, not the ordering phone | Menu | 60 s | 1 |
| Ordering phone, connected | nothing | | 0 |
| Ordering phone, not connected | Menu | 60 s | 1 |
| same, with an order waiting for staff | Access and orders | 3 s | 40 more |
| Any hidden tab | nothing | | 0 |
| **Waiter, order inbox open, connected or not** | **Order lists** | **4 s** | **15 for each list on screen** |
| Waiter, not connected | Orders, ready dishes, requests | 15 s | 12 |
| Waiter, POS, not connected | Floor | 15 s | 4 |
| Kitchen, not connected | Stations, tasks; sold-out list if open | 15 s | 8, or 12 |
| Cashier, not connected | Bills, open bill | 15 s | 8 |
| Owner, manager | nothing | | 0 |

No interval has a random part. The clocks start when each page is opened, so they spread by themselves, except after a common reconnect.

## Finding: the order inbox (M3G-N-02)

All other staff screens stop asking when the live connection works. The order inbox does not. It asks every 4 seconds for every order list on screen, and each unverified order adds one. Every read also opens a writing transaction, because reading is one of the ways old pending orders expire.

**Not harmful as far as the source shows, and old:** it is from M2. Simply stopping it could leave an expired order on screen. So: measure first, change nothing now.

## What one event causes

| Event | Phone of that visit | Each waiter | Cashier | Kitchen |
|---|---|---|---|---|
| Order sent, accepted, refused | 3 reads | 2 to 4 | 2 | 2 at the stations concerned, when accepted |
| Dish started, ready, served | 3 | 1 to 2 | 2 | 1 to 2 |
| Service request | 2 | 2 | 2 | 0 |
| Bill | 2 to 3 | 1 | 2 | 0 |
| **Price or sold out** | **Menu, and price of an open cart: on every ordering phone** | 1 to 2 in POS | 0 | 1 if the list is open |
| Reconnect | 5 to 6 | 3 to 5 | 2 | 2 to 3 |

**Estimate for normal service:** 11 orders a minute, about eight events each, 15 to 20 reads an event: 1,300 to 1,800 requests a minute. All polling together is about 200. **Events, not polling, make the load.**

## Server limits

| Limit | Value | Reached when |
|---|---|---|
| Database connections of the API | 10 (driver default) | One floor view uses up to 5 at once |
| Wait for a connection | 3 s, then an error | More work than 10 connections do in 3 s |
| Transaction | 10 s to begin, 15 s to end | |
| Event sender | Every 250 ms, 20 events a pass, one at a time | About 80 events a second if nothing wakes it earlier (estimate) |
| Sending attempts | 5, then the event is marked failed | |
| Sign-ins for each address | 30 a minute | |
| Guest starts for each address | 40 a minute, fixed | See below |
| Start Ordering for each table | 10 a minute | |
| Menu | 106 dishes, read whole, no memory between requests | Every phone at once after a price change |

## Assumptions to test, not findings

| Id | Assumption | Test |
|---|---|---|
| H1 | More than 10 slow requests at once give errors after 3 s, also for people not involved | W8 |
| H2 | A price change with 40 carts open is the hardest second of the day | W2 |
| H3 | When the network returns, all phones ask within a few seconds, about 500 to 600 requests for 100 phones | W3 |
| H4 | Coming back to a tab asks twice: once by the page, once by the library | Polling measurement |
| H5 | If the server refuses, nobody asks faster | W3 with refusals |

## Two more observations

- **M3G-N-03, P4, hosting:** behind one shared internet address, the 41st phone in a minute is refused for up to a minute. With eight tables this is far away. It belongs to the hosting decision G03/G06.
- **M3G-N-04, P3, observation:** when something unexpected fails, the guest gets a clean error with a number, but the server writes no cause. In load tests I must catch causes outside the product. A log line would be a small product change and needs your approval.`);

w('PERFORMANCE_LOAD_BLUEPRINT.md', `
# Load and response times

## What is really required

**The M3 registry has no load requirement.** Load came in through freeze notes. \`TRD.md\` has targets, marked as proposed:

| Id | Target |
|---|---|
| N01 | 100 clients connected at the same time |
| N02 | 95 % of answers under 500 ms in normal use, reads and writes separate |
| N03 | 95 % of changes visible on other screens within 2 s |
| N04 to N06 | No duplicate orders or payments; right again after reconnect; no data of other visits |

The original plan has the 100-client test in M7. The freeze notes ask for it in M3G. **You decide whether N01 to N03 are limits here** (OD-M3G-05). The 576 orders at once in M3D proved numbering, not speed.

## Honest picture of the restaurant

Ramanam has **eight tables**. So at most eight phones can order at once. A real hundred is:

| Clients | Number |
|---|---|
| Ordering phones, connected | 8 |
| Other phones at open tables | 60 |
| Phones waiting for a table | 20 |
| Waiters, two with the inbox open | 4 |
| Kitchen, one for each station and one extra | 5 |
| Cashier, owner, manager | 3 |

For bursts I add 32 tables, only in the throw-away database. AGENTS.md rule 16 allows that.

## How it is measured

- **No new dependency.** Node's own HTTP client and the \`socket.io-client\` that is already installed.
- **Each simulated phone has its own address,** through an own gateway, as real phones do. Otherwise the address limits would be tested instead of the app. One extra run uses one shared address and expects refusals.
- **Open loop:** requests start by the clock, not when the last one ends. Otherwise a slow server would hide itself.
- **Three times are kept apart:** at the client, in the API, in the database.
- **Change to screen:** from the commit of the change to the moment another client holds the new data.
- **Enough samples:** at least 1,000 reads and 400 writes before a 95 % value is given, 1,000 of a kind for 99 %. Fewer: only middle and highest value.
- **Cold and warm apart.** Two minutes of warm-up do not count, but are reported.
- **Refusals are results.** 409, 410 and 429 are counted by code, never as success.
- **Real browsers:** a few beside the simulated ones, because a program does not draw a page.
- **Same computer:** generator, API and database share it. The result says so. It is no statement about a hosted system.

## After every run

The books are checked with SQL that shares no code with the app: every accepted request is one order, one bill a visit, paid equals payable, receipts equal payments, no number twice, nothing in the wrong visit, no event left over.

## Races

Races are not left to chance. The M3D to M3F tests hold one side at a fixed point and release it. Load runs are extra.

## If a target is missed

1. Repeat once on a quiet computer. Both runs stay.
2. Find where the time goes: waiting for a connection, database, API, computer.
3. Report **CONDITIONAL** with the smallest correction I can see. No tuning without your approval.
4. A broken hard rule stops everything at once.

A load test of limited length never proves that something cannot happen. The report will say what was seen.`);

const H = 'No wrong or double order, bill, payment or receipt; no data of another visit; no deadlock; no unexpected 5xx; nothing stuck';
csv('WORKLOAD_AND_THRESHOLDS.csv', ['Id', 'Name', 'Set-up', 'Actions', 'Length', 'Rounds', 'Hard rules (must hold)', 'Speed target', 'Target from', 'Stop when', 'Mandatory', 'Status'], [
  ['W0', 'One user', '8 tables, 1 phone, 1 of each staff role', 'One full visit; each important page 50 times', '5 min', '1', H, 'none, reference', '', 'Any hard rule broken', 'yes', 'NOT_RUN'],
  ['W1', 'Normal service', '8 tables, 100 clients as listed', '11 orders a minute with accept, cook, serve; service requests; 1 visit in 2 min paid and turned; 1 menu change a minute', '2 min warm-up, 8 min counted, 1 min end', '3', H, 'N02: p95 under 500 ms, reads and writes apart; N03: p95 under 2 s', 'TRD.md, proposed', 'Free memory under 0.7 GiB for 30 s; oldest event over 30 s; five 5xx', 'yes', 'NOT_RUN'],
  ['W2', 'Burst', '40 tables', '30 orders at once; 30 accepts at once; price change and sold out with 40 open carts', '1 min', '5', H + '; stale price and sold-out refused by name', 'All menus right within 5 s; everything answered within 10 s', 'my proposal', 'as W1', 'yes', 'NOT_RUN'],
  ['W3', 'Everybody returns', '100 clients as W1', 'Gateway cut for 10 s while orders and dishes change; one of five rounds with refused access', '1 min', '5', H + '; every screen equals the database; nobody asks faster after refusals', 'Within 10 s after the return', 'my proposal; the client waits up to 7.5 s before it tries again', 'as W1', 'yes', 'NOT_RUN'],
  ['W4', 'All tables turn', '8 tables, old phones stay open', 'Pay 3 cash, 3 UPI, 2 card; close; clean; open; new phones start', '10 min', '1 with 3 turns', H + '; old phones show nothing', 'as W1', '', 'as W1', 'yes', 'NOT_RUN'],
  ['W5', 'Without a break', '100 clients, half the actions of W1', 'as W1', '20 min', '1', H, 'API memory at most 50 MiB higher at the end than after 5 min; connections back to start; no event older than 5 s at the end', 'my proposal', 'as W1', 'yes', 'NOT_RUN'],
  ['W6', 'To the limit', '40 tables', '100, 150, 200, 300, 400 clients, 2 min each', '10 min', '1', H, 'none: the step where p95 passes 500 ms is reported', '', 'p95 over 2 s, 5xx over 1 %, or memory', 'yes, as description', 'NOT_RUN'],
  ['W7', 'T3 under load', 'Isolated copies, with T1, T2 and the permission and finance checks at the same time, as in the failed run', 'T3 unmodified', '10 s each', '20 and 10', 'Every failure has its cause', 'none', 'M3-G-REG-04', '', 'yes, registered', 'NOT_RUN'],
  ['W8', 'No free connection', 'One visit locked by the test, 12 requests on it, 20 from others', 'Lock released after 5 s', '1 min', '5', 'Nothing half written; normal within 10 s', 'none: the answers of the others are described', '', '', 'yes, as description', 'NOT_RUN'],
  ['W9', 'Little memory', 'API limited to 256 MiB, own database to 512 MiB. The computer itself is not filled', 'W1 once', '11 min', '1', H, 'described only', '', 'as W1', 'yes, as description', 'NOT_RUN'],
]);

w('PHYSICAL_PHONE_QR_LAN_PLAN.md', `
# Real phones

## What is registered

M3-MAN-01 has **16 checks**, not one. The freeze notes shorten this to "M3-PH12"; that is only the check that an old phone shows nothing of either visit.

- **13 need a real phone:** PH01 to PH07, PH09 to PH13, PH15 (your decision D-12).
- **3 may be done by browser automation:** PH08, PH14, PH16.
- Not done means **NOT_TESTED**. A desktop result never counts.
- **HTTPS is required.**

The phone test of 23 December cannot be reused: phones came in another way then.

## Where the app works today

| Address | Guest | Staff | Why |
|---|---|---|---|
| \`http://127.0.0.1\` | all | all | Browsers trust it. Computer only |
| \`http://\` in the Wi-Fi | Browsing only | POS and sign-out tested; payments, opening tables and accepting do not work | \`crypto.randomUUID\` is missing (CP12-F-03) |
| \`https://\` in the Wi-Fi | all, to be shown | all, to be shown | Secure cookies need it (CP12-F-04) |

**Finding M3G-N-01:** the HTTPS proxy template in the repository has **no route for live updates**. It was made for a sign-in test. Phones behind it would get no live changes, and PH07 and PH13 would fail for a wrong reason. The production file has the route, but no HTTPS. So the phone test needs its own small HTTPS gateway, as in R04. The app needs no change.

## Set-up

\`\`\`
phone and tablet  --Wi-Fi-->  computer, one HTTPS port
                                gateway: pages, API, live updates
                                API (production mode), 127.0.0.1 only
                                own PostgreSQL, 127.0.0.1 only
\`\`\`

- Throw-away database with Ramanam's dishes. No real orders, no real payments.
- New passwords for the day. The old demo passwords are treated as known to others.
- One port, one private network, no internet access from outside, off after the test.
- QR codes come from the owner's page and carry the "test only" mark.
- The computer's address changes with the Wi-Fi. It is read on the day, never written into a file.

**Certificate**

| Way | Good | Bad |
|---|---|---|
| A. Self-signed, accept the warning | Nothing to install. Worked on Android in R04 | iPhones may refuse the live connection (assumption, not tested). The app then has no second way: its library tries only the first kind of connection |
| **B. Own test authority, installed on test phones, removed afterwards** | Nearest to reality | You install it by hand; only on phones that hold nothing important |
| C. Tunnel through the internet | Easy | Opens the computer to the outside. **Not proposed** |

**Recommendation:** A for Android, B if an iPhone takes part.

## What only you can do

1. Provide phones, and scan and tap.
2. Choose the Wi-Fi, or use a hotspot.
3. Allow the one port in the Windows firewall for private networks, and remove it afterwards. I do not change the firewall.
4. Install and remove the certificate, if way B.
5. Confirm each result.

## Devices

| | Least | Better |
|---|---|---|
| Phones for one table | 2 | 2 different systems |
| Android with Chrome | 1 | 2 |
| iPhone with Safari | 0, then Safari stays NOT_TESTED | 1 |
| Firefox | 0, then NOT_TESTED | 1 |
| Tablet for staff | 0, computer instead | 1 |

One phone in two browsers is **not** two devices. PH04, PH05 and PH12 need two.

## Checklist

About 60 to 90 minutes. Phone A and phone B, table T3, staff on the computer or tablet.

| Step | Do | Must happen | Check |
|---|---|---|---|
| 1 | A scans the printed T3 code; table closed | T3 opens over HTTPS, menu, no ordering | PH01, PH02 |
| 2 | Waiter opens T3; A only waits | Within 20 s A offers Start Ordering | PH03 |
| 3 | A presses Start Ordering | Works at once, no waiter needed | PH03 |
| 4 | B scans T3 | Menu only | PH04 |
| 5 | A orders two dishes, one with a note, reads the allergy hint | Waits for staff; kitchen sees nothing yet | PH06, PH07 |
| 6 | Waiter accepts, kitchen starts, ready, served | Note in the kitchen as typed. A follows each step | PH06, PH07 |
| 7 | Owner changes a price and marks a dish sold out while A has both in the cart | A sees both and accepts the price by hand | extra |
| 8 | A asks for water | Waiter sees it, completes it | PH08 |
| 9 | A turns off Wi-Fi for 60 s; kitchen changes a dish; A returns | Right without reload | PH13 |
| 10 | The gateway drops the answer of one order | One order | PH14 |
| 11 | Same again; A closes the browser, opens it and changes the cart | The earlier order is explained first | PH15 |
| 12 | Waiter releases A | A loses access at once; B starts | PH05 |
| 13 | A goes offline before the release and returns after it | Nothing private on A | PH05, PH12 |
| 14 | B asks for the bill; cashier takes cash | B sees paid and the receipt | PH09, PH10 |
| 15 | Cashier presses twice | One payment | PH16 |
| 16 | Close, clean, open T3 again; B looks | B's access has ended | PH10, PH12 |
| 17 | A scans the same code, starts | Empty cart, no old order | PH11 |
| 18 | B still open, back button, reload | Nothing of either visit | PH12 |
| 19 | UPI at table T1, card at table T2 | One receipt each; nothing real is charged | PH09 |
| 20 | Tablet: two POS tabs, two tables | Carts stay apart | extra |
| 21 | Tablet without Wi-Fi: sign out, reload | Stays locked, "try again" | extra |

## What is written down for each step

Device, system and version, browser and version, address, time, run number, expected, seen, picture, server log lines without secrets, database state, your confirmation, failure, cleanup.

Three kinds of proof stay apart: **seen by you**, **in the database**, **in a picture**. The reviewer can check the last two alone. For the first they must watch or repeat.

## If something is missing

| Missing | Effect | Choice for you |
|---|---|---|
| Any phone | 13 checks NOT_TESTED. The registry allows reporting this, but D-12 calls them mandatory | Wait, or accept the gap in writing |
| Second phone | PH04, PH05, PH12 NOT_TESTED | Borrow one |
| iPhone | Safari NOT_TESTED | Accept or borrow |
| Port cannot be opened | As without phones | Hotspot, other computer |`);

w('D_C02_RECONCILIATION_DECISION.md', `
# D-C02: the check of an old first order

**Recommendation: keep it now. Decide today that it goes in the first release after the real cutover.**

## What it is

Before Start Ordering, a phone sent its first order without being known. If the answer was lost, the phone may ask \`POST /guest/orders/initial/reconcile\`: did my order arrive? Rule 13 of the decision record keeps this until M3G looks at it.

## Who still needs it

| | |
|---|---|
| Can today's pages create such an entry? | No. They only read old ones (\`orderSubmission.ts:173\`) |
| Can today's server create such an order? | No. The send route always answers 410 |
| How long is an old entry usable? | 30 minutes, the life of the old bootstrap. Then the answer is 401, and the phone says it cannot be checked |
| And after the visit is closed? | Refused with 409 |
| What does the cutover demand? | Zero open visits, checked by a preflight |

So **after the cutover, no phone can get "yes, it arrived" any more.** Every old visit is closed. Before the cutover, the route has a use: an old phone at an open visit.

The real database has not been moved yet (CP03-F-03). That is why "now" is too early. Looking at the database is also not enough: the open question sits on the phone, not on the server.

## Options

| | Effect | Risk |
|---|---|---|
| **A. Keep now, remove in the first release after the cutover** | Nothing changes today. The decision is made, no longer open | None now |
| B. Remove now, answer 410 | Less code. Decision record, contract, nine test files and the M3 gate change; new R1 proof | A phone at an open visit during a move could be told nothing, and its guest might order twice |
| C. Keep for ever | Nothing to do | Dead code on a public route |

**Never, in any option:** build or send an order again from what the phone remembers.

## Conditions for the later removal

1. The cutover is done, with zero open visits.
2. At least 24 hours have passed. 30 minutes would be enough for the server; the rest is reserve.
3. The phone side goes in the same release: old entries become "cannot be checked, please ask staff".
4. \`POST /guest/session/recover\` is a question of its own. In today's page only this old branch calls it (\`orderSubmission.ts:89\`). It stays until you decide on it separately.
5. Rule 13 and the M3 gate list are changed with your approval.

## Proof in M3G (MG-39), without changing anything

| # | Case | Answer |
|---|---|---|
| 1 | Order arrived, answer lost, asked within 30 minutes | Arrived, with number |
| 2 | Order did not arrive | Not arrived; the key can never be used |
| 3 | Asked twice at once | Same answer twice, one record |
| 4 | Bootstrap older than 30 minutes | 401, nothing written |
| 5 | Visit closed | 409, nothing written |
| 6 | Bootstrap of another phone or visit | Refused, nothing told |
| 7 | Wrong or missing token or key | Refused |
| 8 | Zero open visits, old entries on the phone | No "arrived" possible. This is the proof for the later removal |
| 9 | Page loaded before the change | Clear message, no second order |

Most cases exist as tests already; 8 is new. Tables for orders, tasks, bills and payments are compared before and after.`);

w('C06_F_03_FIELDS_REVIEW.md', `
# C06-F-03: two fields nobody uses

**Recommendation: keep them, mark them as outdated, and remove them together with D-C02 after the cutover.**

## The fields

In the request that accepts a guest order (\`packages/contracts/src/orders/index.ts:92-93\`):

| Field | Form | Once meant |
|---|---|---|
| \`verifyGuestCredentialId\` | id, optional | The phone the waiter had looked at |
| \`correlationRef\` | 4 to 16 characters, optional | The short code on that phone |

## Who sends and who reads them

- **Today's staff page** sends only the version.
- **Old staff pages** that were never reloaded may send them.
- **The server** does not use them for permission, price, order or phone. An old order of an unknown phone is refused with or without them.

## Not quite ignored

They are part of the fingerprint for repeated requests (\`orders.service.ts:698\`). The same key, once with and once without them, is refused as "different content". That is safe: nothing is accepted twice. But it means:

- removing them from the fingerprint would change how a repeat across an update is answered;
- removing them from the request form would give old pages a technical error in place of the clear refusal, because unknown fields are not allowed.

## Options

| | Effect | Risk |
|---|---|---|
| **A. Keep; remove after the cutover, when all staff tabs were reloaded (CP12-L-01)** | Nothing now | None |
| B. Only a comment "outdated" in the contract now | Shared file changes, so both gates must run on a new commit | Small, but costs a full run for a comment |
| C. Remove now | Contract change; three test files send them on purpose | Old pages get an unclear error |

I recommend A **without** the comment now. The note belongs into the decision record of M3G.

Different things that stay untouched: the same short code inside answers and records, and the unused event C06-F-04.

## Proof in M3G (MG-40)

| # | Request | Answer |
|---|---|---|
| 1 | Without the fields | Accepted |
| 2 | With right, wrong and made-up values, ordinary order | Same result as without |
| 3 | With right values, order of an unknown phone | 409, nothing written |
| 4 | Badly formed value | 400 |
| 5 | Same key, same fields, twice | One acceptance, same answer |
| 6 | Same key, fields only once | 409, one acceptance |`);

csv('EVIDENCE_REUSE_MATRIX.csv', ['Evidence', 'From', 'Use in M3G', 'Why'], [
  ['Full M1 and M2 gates of R04 and before', 'docs/evidence', 'No. History only', 'Registry asks for fresh runs; code changed'],
  ['M3F author M3 gate, 647 checks', 'M3F_COMBINED_AUTHOR', 'No', 'Same bytes, but the schedule asks for the M3 gate in M3G'],
  ['T1 to T8 in M3B to M3F', 'each package', 'Comparison only', 'Fresh run inside the M2 gate'],
  ['One M2 run in M3G', 'MG-02', 'Also counts for MG-01, MG-07, T1 to T8 of MG-27 and the M2 widths of MG-26', 'It contains them, on the same commit'],
  ['Mutant controls of M3B to M3F', 'each package', 'Yes, while the product is unchanged', 'Same bytes; both reviewers accepted them'],
  ['Independent race suites M3B to M3F', 'antigravity packages', 'Yes, while the product is unchanged', 'as above'],
  ['Orders and receipts between the M3E and M3F builds', 'M3F packages', 'Yes', 'No new build'],
  ['576 orders at once', 'M3D', 'Yes for numbers; no for speed', 'No times were measured'],
  ['Phone test R04', 'R04 records', 'No', 'Way of access changed'],
  ['CP01 idle-connection sweep', 'M3B_CP01, evidence/harness-fetch', 'As a lead for MG-06', 'Other arrangement of programs'],
  ['Author runs, for the reviewer', 'M3G author package', 'Only as information', 'Critical rows need the reviewer\'s own run'],
  ['Any row, after a product change in M3G', '', 'Lapses for everything that depends on it; both gates run again', 'SOURCE_AND_DEPENDENCY_MAP.md'],
]);
