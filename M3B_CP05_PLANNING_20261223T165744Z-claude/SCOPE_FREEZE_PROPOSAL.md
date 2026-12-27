# CP05 scope proposal

**UNAPPROVED. Takes effect only by explicit owner decision.**

## MUST

| # | Item | Source | Decision |
|---|---|---|---|
| 1 | Close `POST /guest/orders/initial`; no other public way to an unverified order | C4 handoff 1 | D5-1, 2, 3 |
| 2 | Staff way out of every old waiting order, proven on the real screens for Waiter, Manager, Owner | C4 handoff 1 | D5-4 |
| 3 | Cutover check: visits, orders, credentials, migrations, index | D-13, CP03-F-03 | D5-5 |
| 4 | Move all 63 tests with proven parity; M2 browser specs green **unadapted** | C4 handoff 1, 3 | – |
| 5 | CP04-R-01, including the two further files; both orders; full suite green | C4 handoff 2 | D5-6 |
| 6 | G06 in the repository; mapped assertions replaced; G03 untouched | C4 handoff 3 | D5-7 |
| 7 | M3B gate `M3-G-RES-01` and `M3-G-RES-02` | FZ handoff, M3-RES-02 | **D5-9, scope expansion** |
| 8 | Full M3B regression of CP01 to CP04 | FZ handoff 5 | D5-10 |

## SHOULD

| # | Item | Decision |
|---|---|---|
| 9 | Repair the M2 price check that checks nothing | D5-12 |
| 10 | Open independent checks in the CP05 acceptance | D5-11 |

## OUT OF SCOPE

Waiter verification, replacement and promotion routes and their screens; live staff updates (M3C). Order numbers (M3D). Visit carts (M3E). Sign-out, full race suite (M3F). Full M1 and M2 gates, load repeats, real phones (M3G). G05-REQ-11 (M4). Migrations, dependencies, redesign, push, tag, deployment, any real cutover.

## Stop and ask

Baseline mismatch; an unexpected product fault; a schema change that seems needed; an assertion that cannot be kept or mapped; a policy question not answered here; a protected resource that differs; cleanup that fails.
