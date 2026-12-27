# What failed, and what was repeated

Nothing was repeated with a lower load. Every first result is kept.

| What | Cause | Then |
|---|---|---|
| W2 round 3, stopped at 0.645 GiB free | Chrome was opened 10 s before the start and used 2.4 GiB. API steady at 377 MiB. All own processes gone after 0.3 s, books right | Owner closed Chrome and approved one repeat. Passed. `evidence/failed/W2-r3-aborted` |
| W3 round 1, six unexpected refusals | My program: a simulated waiter pressed "accept" on orders that my script had just accepted. The server refused with 409, as it should | Such double presses during the cut are now counted as such. Whole round repeated. `evidence/failed/W3-r1-double-press` |
| W4, one dropped request | My program: it closed the gateway before it had read an answer. The server had answered 200 in 14.5 ms | Closing order corrected, whole run repeated. `evidence/failed/W4-closing-race` |
| Bill-list diagnosis, stopped by the watchdog | API at 951 MiB with 9,000 bills, and a Windows update at the same time | All figures were written before. Not repeated. `evidence/watchdog/dev-history` |
| NG-12 and NG-15 refused to start | 1.33 GiB free during the Windows update | Started later with enough memory |
| Books check missed a deleted order | All its questions began at the order itself | Compared with the event log and the clients' answers too, before the first counted run |
| Polling, one row 15 and not 19 | My sum was wrong, the sealed map was right | Checked in the library source. `evidence/failed/MG-36-first-prediction-19.json` |
| Watchdog, before use | One crash and one false stop | Corrected, then proven again. See WATCHDOG_VALIDATION.md |

The tools changed twice during the counted runs: `run.mjs` before W3 and `world.mjs` before W4 (`evidence/load/tools-*.sha256`). W0, W1 and W2 ran with the first version. Neither change touches the load or a limit. Folders named `dev-…` are trials and do not count. Decisions: `evidence/load/execution-decisions.jsonl`.
