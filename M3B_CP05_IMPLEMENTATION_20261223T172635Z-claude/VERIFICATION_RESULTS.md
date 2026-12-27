# Verification results

Candidate `b8d60133a0a20c7d8c6403b2563bbf989e7817da106e4f5aa3e45c221d28b68e`, frozen before the final runs and unchanged since. Author results; independent acceptance is still required.

| Suite | Result | Evidence (`evidence/green/`) |
|---|---|---|
| Frozen install, build, types, lint | exit 0; lockfile unchanged | `static.txt`, `install.log` |
| API unit | 58 of 58 | `api-unit.log` |
| Guest, operations components | 91 of 91, 63 of 63 | `guest.log`, `operations.log` |
| Harness, configuration, preflight, gate controls | 109, 7, 9, 10: all pass | `harness.log`, … |
| **Integration, fresh copy, repository runner** | **186 of 186** | `int-fresh.log` |
| **Integration, enforced, largest file first** | **186 of 186** | `int-largest-first.json` |
| **Integration, enforced, smallest file first** | **1st attempt 185 of 186; 2nd 186 of 186** | `int-smallest-first.json`, `../failed/int-smallest-first-1` |
| Pairs in both orders, six files alone | pass; two needed a second attempt | `final-int.txt`, `pair-*`, `alone-*` |
| Race checks | 23 checks × 20 = 460 of 460, counted | `races-20x-count.txt` |
| New race checks for old orders | 3 × 20 = 60 of 60, counted | `races-legacy-count.txt` |
| Preflight on real databases | 19 of 19 cases | `preflight-real-final.json` |
| Browser: claim 9, release 6, old orders 6, QR 7, POS 9, journey 1 | 38 of 38 | `gate/browser.json` |
| Two tabs without coordination | 20 of 20 | `nolocks-20x.txt` |
| M2 browser specs, unadapted | 7 of 7 files | `../m2-specs-final/` |
| T1 to T8, unadapted | 8 of 8; money exact | `financial.json` |
| Page of the previous version | 1 of 1 | `../stale-page-final/` |
| M3B gate | 326 of 326 checks, 31 of 31 requirements | `gate/` |
| CP03 tests on a30c4a6 | 26 of 28 fail, as they must | `ind01-a30c4a6.json` |

The actual file order of every enforced run is in its JSON file (`order`), one process per file, with start time and exit code.

## Failed attempts, all kept in `evidence/failed/`

| Attempt | Reason |
|---|---|
| Smallest first; m2c then release; release alone | One HTTP 500 each: order-number collision R04I-C-02, proven in the database log |
| guest-claim and reconciliation during development (n1, n2, n3) | Time limit of 5 s while the whole computer was ten times slower; control runs right after normal; no limit raised |
| Harness, 3 of 109 | My copy was no Git repository; given one, 109 of 109 |
| M2 spec m2c-ramanam | My runner used a wrong database name; spec unchanged |
| Preflight proof, three starts | Mistakes in my proof script |

A correction worth knowing: once I first read a run as passed because a pipe hid its exit code. It had failed (n3). Later runs keep the runner's own exit code.
