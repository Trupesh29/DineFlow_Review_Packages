# Fresh browser and phone fixture plan (NOT provisioned; awaiting owner authorization)

The original R04 audit DB is gone; do not present new data as R04 history. Label everything
`R04-IA-<runid>` (independent acceptance).

**Runtime:** one new owned Postgres container and volume (loopback), Ramanam seed, built dist from the
accepted commit, API and static proxy on loopback. Take a `pg_dump` into the package before any
teardown. "Stop" stops processes only; deletion needs an explicit "delete".

**Scenarios (fresh tables):**

| Table | Scenario | Checks |
|---|---|---|
| T1 | guest QR order, verify, kitchen, serve, guest **Request bill**, cashier Begin checkout, Finalize, cash settle, close, clean | L01; receipt on phone; old QR session 401 |
| T2 | POS order, cancel queued line, serve rest, served waiver, NO_CHARGE close | no payment or receipt |
| T3 | unpaid departure then manager historical settlement | M2F exception path |
| T4 | two stations queued, one blocked | K01, station isolation |
| T5 | guest cart, cart edit, modal dialogs | G03 focus, G01 layout |
| T6–T8 | free | ad-hoc |

**Skydive:** waiter 390/768/1024 (W01 Requests), guest 320/390/768 (G01, G02, G03), owner/manager
(M01, STATUS-01), kitchen first login (K01).

**Physical phone (M2-UX-02, manual):** needs a LAN binding, which changes network exposure. Ask for
that approval separately; use a short window on a trusted network, then revert to loopback.
Also check by hand: F-CART on a throttled connection, and a screen reader pass.
