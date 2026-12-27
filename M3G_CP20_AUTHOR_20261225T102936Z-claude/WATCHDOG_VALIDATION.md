# Memory watchdog

- Reads free memory every 250 ms. The first reading under 0.7 GiB stops everything; the start needs 1.5 GiB.
- A workload cannot run without it: it ends itself after 2 s without a sign from the watchdog.
- After a stop, a lock file prevents any new workload until it is removed on purpose.
- Proven before use: 21 of 21 checks, repeated five times, then three times after the last correction (`evidence/watchdog/validation*.log`, `validation.json`).
- **In real use** it stopped two runs, W2 round 3 and the bill-list diagnosis, and refused two starts. All own processes were gone 0.30 and 0.33 s after the stop.
- Longest gap between two readings in a counted run: 268 ms.
- No four-core limit: processors unlimited for every run (`serverLimits` in `evidence/load/execution.jsonl`).
