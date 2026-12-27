# Implementation blueprint

Working groups. **The registry has no checkpoint numbers for M3F; please assign them.** Each group ends with its own author gate and sealed package; the next starts only after PASS.

## A. Payments and races (R1)

- **Requirements:** M3-FIN-02 with F-NEW-08, M3-FIN-03, M3-SYNC-05, M3-SYNC-01.
- **Confirmed files:** `billing/billing.service.ts` (two callers), new `billing/receipt-number.ts`. Tests: new `billing/tests/receipt-number.int.test.ts`, an order race file, stronger check in `m2e.int.test.ts`, list in `apps/api/package.json`, gate registry.
- **Red first:** MF-01, 02, 03 fail with 500 today.
- **Checks:** MF-01 to MF-14. **Not included:** format, date, sequence, arithmetic.
- **Stop:** any need for a migration; any changed paisa.

## B. Live menu and recovery (R1)

- **Requirements:** M3-SYNC-02 with CP14-F-01, M3-SYNC-03.
- **Confirmed:** `menu/menu.service.ts` (seven actions), `GuestTablePage.tsx` (ask for the table again while no visit is open). **Likely none:** gateway, both `realtime.ts`.
- **Red first:** MF-15, 18, 22 fail today.
- **Checks:** MF-15 to MF-23. **Not included:** prices in events, tax events.
- **Stop:** an event that needs a contract change.

## C. Sign-out and access (R1)

- **Requirements:** M3-SEC-03 with R04F-A13, M3-SEC-01.
- **Files:** see `LOGOUT_AND_ACCOUNT_LIFECYCLE.md`. New test: route table read from the application itself.
- **Red first:** MF-24, 25, 26 fail today.
- **Checks:** MF-24 to MF-33. **Not included:** server sign-out, cookies, hosting items.
- **Stop:** an order that could be sent twice or lost; a route that answers wrongly (report first).

## D. Words and colours (R3)

- **Requirements:** C06-F-06, M3-REG-02 with F-NEW-11.
- **Files:** `WaiterFloorPanel.tsx`, `tokens.css`, `Button.tsx` (text colour from a token, default white), `WorkspaceShellFrame.tsx` (role mark from the signed-in person), brand-coloured text where a role needs dark text.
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
