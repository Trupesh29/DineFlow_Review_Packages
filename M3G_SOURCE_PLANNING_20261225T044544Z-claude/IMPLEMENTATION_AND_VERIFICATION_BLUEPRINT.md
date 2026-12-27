# Plan

**M3G is verification. No product change, migration, contract change or new dependency is proposed.** M3A already says so: "Test and evidence work only".

The registry has no checkpoint numbers for M3G. CP19 to CP21 are my proposal.

```
CP19 gates and T3  ->  CP20 load  ->  CP21 phones and decisions  ->  combined author run
```

If nothing in the repository changes, the tested commit is the frozen one, `74c0753`. Then **each big gate runs once for the author and once for the reviewer**, not once per checkpoint.

## CP19: gates and T3

| Step | Work | Stop when |
|---|---|---|
| 1 | You start Docker Desktop. Read-only fingerprint of everything protected | Any difference from the freeze |
| 2 | Clean copy at the commit, 120 history files, two offline installs | A hash is wrong; something must be downloaded that you did not allow |
| 3 | Adapter with 11 rules, one test each, controls NG-01 to NG-07 | One rule cannot be met without changing a gate: ask you |
| 4 | **Cheap checks first:** M2 dry run, M2F upgrade alone, M1 stages 1 and 7 alone, the three M1 browser files | Any failure: diagnose before the long run |
| 5 | Whole M2 gate, profile `full`, M1 inside | Any stage fails |
| 6 | Whole M3 gate; map of 55 requirements; map of changed admission tests | A requirement without a check |
| 7 | T3, see below | |

**T3 (RAM-UPG-F01).** The failed request was the one at `scenarios.ts:400`. It came after several seconds without any request from the test program, while that program was also blocked by database calls. The test gateway of that day closed idle connections after 5 seconds.

There is a **lead**: in M3B CP01, with a gateway in a separate program, 25 of 150 such pauses gave `ECONNRESET`, and none of 150 with a longer limit. All my gateways since then have the longer limit. **It is not a proof:** in the arrangement of the failed run the same sweep found nothing.

| Runs | Gateway | Purpose |
|---|---|---|
| 20 | As the M2 harness has it | The registered requirement |
| 10 | As in the failed run, 5 seconds, same load | Does it come back, and with which code? |
| Control | One planted cut | The capture works |

Recorded without touching the test: error code and cause from Node's own diagnostic channel, arrival and end of each request at gateway and API, idle time of the connection. The words used in the report: "explained by", "not reproduced", or "open". Never "resolved" without a cause.

## CP20: load

| Step | Work | Stop when |
|---|---|---|
| 1 | Load program and SQL check, controls NG-11 to NG-16 | A control is not noticed |
| 2 | W0, W1, W2, W3, W4 | A hard rule breaks |
| 3 | W5, W6, W8, W9 | Memory limit |
| 4 | Polling measured against the table | |
| 5 | Report; if a target is missed: cause and smallest correction, **not carried out** | You decide |

## CP21: phones and decisions

| Step | Work | Stop when |
|---|---|---|
| 1 | HTTPS gateway with live updates, bound to one address; tried on the computer first | |
| 2 | Automation for PH08, PH14, PH16 | |
| 3 | Your 60 to 90 minutes with the phones | Private data on a wrong phone: stop at once |
| 4 | Proof for D-C02 and C06-F-03 | An answer differs from the table |

CP21 needs your time and phones. It can move before CP20 or after the rest; it depends only on CP19.

## Combined author run

Widths, finance with the one-paisa control, all maps, protected things before and after, 44 checks, 18 controls, one sealed package. Then the reviewer.

## If a product defect is found

1. Stop, keep everything, report rank and cause.
2. You approve one small correction.
3. Red test first, then the correction, uncommitted in the repository as before.
4. In the throw-away copy it is committed, because the M2 gate tests commits only.
5. Everything that depends on it runs again, and both big gates.
6. Two failed corrections of the same thing: stop and recommend a specialist.

## Where things go

| | Place |
|---|---|
| Adapter, load program, phone gateway, maps | Evidence package, folder `tools` |
| Repository | Nothing. A milestone record under `docs/milestones/M3` only if you want one (OD-M3G-02) |
| Throw-away copy, databases, containers | Removed at the end, by label |

**Way back:** nothing to undo in the repository. Own servers, volumes and networks carry the run's label and are removed by it.
