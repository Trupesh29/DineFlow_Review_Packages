# Speed: what was measured and why

## Normal service (W1): targets met

Three rounds together, all values pooled: reads p95 186.4 ms (51163 values), writes p95 116.3 ms (2335). Change to screen by round: 391, 385.2, 415.4 ms p95, counted from sending the change. A real waiter page drew all 88 orders of each round, at most 588.8 ms after sending.

## Findings

| Finding | Suggested weight | What | Measured |
|---|---|---|---|
| **M3G-N-13** | P2, speed | Every kitchen, order, service and bill event makes each cashier and manager screen load the whole bill list and the open bill again. A repeated load does not cancel the old request in the browser, and a browser sends six at a time | Burst: up to 52.1 s on the manager's screen, wanted 10 s. The server itself needed at most 7.2 s |
| **M3G-N-14** | P2, grows with time | The bill list has no limit: it sends every bill ever made, settled ones too | 1 bills: 22.7 ms, 2 KiB; 300 bills: 48 ms, 243 KiB; 1000 bills: 91.5 ms, 808 KiB; 3000 bills: 222.1 ms, 2423 KiB; 9000 bills: 698.2 ms, 7269 KiB |
| **M3G-N-15** | P3 | One locked visit can hold all ten database connections. After 3 s, other tables and staff screens get a 500 | 8 to 17 answers of 500 a round, in five rounds; normal again after about 1 s |
| **M3G-N-04** | P3, known | The log of a 500 has path and time but no cause | Confirmed. My probe had to find it: "timeout exceeded when trying to connect" |
| **M3G-N-02** | P3, known | The order inbox asks every 4 s, connected or not | Small: 1.3 % of all requests in W1, 15 a minute for each inbox, p95 96.1 ms |

## Why the burst misses its target (M3G-N-13)

1. Thirty orders at once cause some 250 events in a few seconds.
2. `apps/operations/src/lib/realtime.ts` marks everything under "billing" as old for each of them. The cashier's and the manager's screen then ask for the list and the open bill, about 240 times each.
3. The browser sends six requests at a time to one server; the rest queue in the browser. That queue is the long wait.
4. A real cashier page asked exactly as often as the simulated one (216 and 216) and waited as long (32.5 s) in the trial `evidence/load/dev-g1-W2-r1`.

Guests were not affected: their slowest answer in any burst took 1.0 s. The test uses 40 tables and 30 orders in the same second; Ramanam has 8 tables.

## Why it can get worse (M3G-N-14)

`getBills` in `apps/api/src/modules/billing/billing.service.ts` has no limit and no date. Measured with one user and nothing else running, on copies of one paid visit. With 9,000 bills the API itself grew to 951 MiB. This was an extra diagnosis, not an approved workload; the watchdog stopped it after the last figure was written.

## Other measurements

- **Database connections:** ten, all in use at peaks. Longest wait in W1 57.5 ms, in the burst 601.5 ms, against a limit of 3,000 ms.
- **Price change with 40 open carts:** 160 requests, all menus right after 1.0 to 2.3 s.
- **Return after 10 s without a connection:** at most 137 requests in one second.
- **Load:** the plan estimated 1,300 to 1,800 requests a minute for W1; it was 2183 to 2274.

## Limits of these figures

- Clients, API and database share one laptop. No Wi-Fi and no real phones: that is CP21.
- A simulated client does not draw. Real pages ran beside it in W1 and in the polling run.
