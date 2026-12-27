# M3G CP20: load, speed and memory

**Verdict: M3G CP20 CONDITIONAL — OWNER DECISION OR ESSENTIAL VERIFICATION REQUIRED**

All approved workloads ran in full, W7 in CP19. No wrong money, no lost or double order, no data of another visit, no deadlock. Conditional because one speed target was missed and two points need your decision (OWNER_DECISION_HANDOFF.md).

| Workload | Result |
|---|---|
| W0 | Reference taken |
| W1 | All hard rules and all targets met in three rounds. The uncounted end took 13 to 18 s and not 1 min: the program ends when everything is at rest |
| W2 | All hard rules met. Menus right after 1.0 to 2.3 s: target met. TARGET MISSED: the slowest answer took 31.9 to 52.1 s, wanted 10 s |
| W3 | Hard rules met; everybody back after 4.6 to 5.0 s, wanted 10 s |
| W4 | Hard rules met: 24 payments, 24 receipts, nothing on old phones |
| W5 | All targets met: memory 374 MiB after 5 min, 384 MiB at the end |
| W6 | Under 500 ms up to 300 clients (reads p95 468.2 ms); with 400 clients 7223.2 ms. No 5xx |
| W8 | Nothing half written, normal again after about 1 s. While the visit was locked, 8 to 17 requests a round got a 500, also from other tables and screens |
| W9 | Hard rules and W1 targets met. The limit of 256 MiB is on the JavaScript heap: the whole API process used up to 311 MiB |
| Polling | Every page within 10 % of the plan |

## Findings

| Finding | Suggested weight | What | Measured |
|---|---|---|---|
| **M3G-N-13** | P2, speed | Every kitchen, order, service and bill event makes each cashier and manager screen load the whole bill list and the open bill again. A repeated load does not cancel the old request in the browser, and a browser sends six at a time | Burst: up to 52.1 s on the manager's screen, wanted 10 s. The server itself needed at most 7.2 s |
| **M3G-N-14** | P2, grows with time | The bill list has no limit: it sends every bill ever made, settled ones too | 1 bills: 22.7 ms, 2 KiB; 300 bills: 48 ms, 243 KiB; 1000 bills: 91.5 ms, 808 KiB; 3000 bills: 222.1 ms, 2423 KiB; 9000 bills: 698.2 ms, 7269 KiB |
| **M3G-N-15** | P3 | One locked visit can hold all ten database connections. After 3 s, other tables and staff screens get a 500 | 8 to 17 answers of 500 a round, in five rounds; normal again after about 1 s |
| **M3G-N-04** | P3, known | The log of a 500 has path and time but no cause | Confirmed. My probe had to find it: "timeout exceeded when trying to connect" |
| **M3G-N-02** | P3, known | The order inbox asks every 4 s, connected or not | Small: 1.3 % of all requests in W1, 15 a minute for each inbox, p95 96.1 ms |

## State of the checks

44 checks: 23 AUTHOR_VERIFIED, 20 NOT_RUN, 1 CONDITIONAL. 18 planted faults: 16 caught, 2 belong to the combined run.

The repository is unchanged at `beb3b47`. NON-DEPLOYABLE. CP21 has not begun.
