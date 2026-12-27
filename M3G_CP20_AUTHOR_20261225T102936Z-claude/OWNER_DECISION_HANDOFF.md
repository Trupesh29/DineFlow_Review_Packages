# Your decisions

## 1. The bill screens (M3G-N-13 and M3G-N-14)

| Option | For | Against |
|---|---|---|
| **A. Correct both before CP21** (I recommend this) | CP21 then tests the final product. The unlimited list is there today and grows every day | A product change: new commit, gates and W2 again |
| B. Go to CP21, correct before real use | CP21 can start sooner | Parts of CP21 may have to be repeated |
| C. Accept | No work | Billing gets slower with every bill |

A small correction could be: load only open bills and today's settled ones, and at most one reload at a time for each screen. I have changed nothing.

## 2. Errors while one visit is locked (M3G-N-15) and the missing cause in the log (M3G-N-04)

I recommend one log line with the cause, together with option A. The lock case is rare; a named answer ("busy, try again") can wait until after CP21. MG-35 stays CONDITIONAL until you decide.

## 3. For CP21

Please confirm the devices, the network, the permission for HTTPS and ports, and when you are available.

## All findings

| Finding | Suggested weight | What | Measured |
|---|---|---|---|
| **M3G-N-13** | P2, speed | Every kitchen, order, service and bill event makes each cashier and manager screen load the whole bill list and the open bill again. A repeated load does not cancel the old request in the browser, and a browser sends six at a time | Burst: up to 52.1 s on the manager's screen, wanted 10 s. The server itself needed at most 7.2 s |
| **M3G-N-14** | P2, grows with time | The bill list has no limit: it sends every bill ever made, settled ones too | 1 bills: 22.7 ms, 2 KiB; 300 bills: 48 ms, 243 KiB; 1000 bills: 91.5 ms, 808 KiB; 3000 bills: 222.1 ms, 2423 KiB; 9000 bills: 698.2 ms, 7269 KiB |
| **M3G-N-15** | P3 | One locked visit can hold all ten database connections. After 3 s, other tables and staff screens get a 500 | 8 to 17 answers of 500 a round, in five rounds; normal again after about 1 s |
| **M3G-N-04** | P3, known | The log of a 500 has path and time but no cause | Confirmed. My probe had to find it: "timeout exceeded when trying to connect" |
| **M3G-N-02** | P3, known | The order inbox asks every 4 s, connected or not | Small: 1.3 % of all requests in W1, 15 a minute for each inbox, p95 96.1 ms |
