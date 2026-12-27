# Owner Decision Handoff — CP19 Closure & Commit Authorization

## Ready-to-Use Owner Reply
> 1. **IA05 RAM Safeguard:** I ratify Option (a) — accept the single historical `< 10 s` dip (`0.17 GiB` at `09:49:42.822Z`) in C04 for internal CP19 closure only. Retain strict `0.7 GiB` abort floor for CP20/CP21.
> 2. **FC01 Controlled Local Commit:** I authorize Antigravity to apply `C01/PROPOSED_CHANGE.patch` (`apps/api/src/modules/restaurant/tests/m2a.int.test.ts:225`, `'T1'` → `'T8'`), verify `git write-tree` equals `689a3a2b7f87a32e811038a1ea355d4be40ea32a`, and create exactly one local commit on `Trupesh2` (`Trupesh29 <trupeshhingrajiya599@gmail.com>`, message `test(m3g): isolate reverse-order restaurant fixture`, zero AI trailers). No push, no tag, no CP20 execution yet.

## Remaining / Inherited Obligations (Unchanged)
- **CP20 (`W0–W9`):** Performance/load, pool limits, polling, TRD `N01–N03` option C, strict `0.7 GiB` abort floor.
- **CP21:** 16 manual checks (`13` physical phone mandatory), HTTPS gateway w/ `/socket.io/`, private network/port/TLS approval, owner availability.
- **`D-C02` & `C06-F-03`:** Retain now; retire post-cutover (`CP03-F-03` >= 24h).
- **`M3H`, `M4 G05-REQ-11`, `Q01`, `CP12-L-01`, `CP12-L-02`, hosting `G03`/`G06`, `CP12-F-03`/`F-04`, P4 (`C08-F-01`, `C09-F-01`, `M3F-N-06`, `M3F-N-07`), Firefox/Safari/tablet limits.**
- **Test-only readability backlog:** Stale comment `"The seeded T1"` and variable `t1` in `m2a.int.test.ts:224-225` (deliberately unchanged for exact-tree equivalence).
