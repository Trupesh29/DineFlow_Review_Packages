# Decisions

| Id | Question | Recommendation | Other ways | Effect |
|---|---|---|---|---|
| **OD-M3G-01** | What belongs to M3G? | Three registered requirements, T12, widths, load as measurement, and the two old questions | Only the registry: load goes to M7 | Load is not registered; you make it part or not |
| **OD-M3G-02** | How is it cut? | CP19, CP20, CP21, one combined acceptance. **No commit if nothing changes**; the freeze is then a decision with evidence | A commit with a milestone record in `docs/milestones/M3` | A commit after the gates means the gates tested its parent. For documents only that is acceptable if you say so |
| **OD-M3G-03** | How are the old gates kept away from protected servers? | Adapter outside the repository, gates unchanged | Small changes in the harness; then new commit and new proof | Without it, no M1 or M2 run is allowed |
| **OD-M3G-04** | Is M1 inside M2 enough? | Yes. M2 demands all six M1 stages | A second M1 run alone, ~15 min | None on cover |
| **OD-M3G-05** | Are 500 ms and 2 s limits? | Hard rules must hold. Speed targets apply to W1; a miss gives CONDITIONAL and comes to you | Only measure; or fail at once | Decides what a slow result means |
| **OD-M3G-06** | Which load? | W0 to W9 as in the table, 100 clients, 32 extra tables in the throw-away database, about 100 min | Without W5, W6, W9: about 50 min | Less is known about long use and limits |
| **OD-M3G-07** | Computer limits? | Start at 1.5 GiB free, 2 wanted; stop under 0.7. One heavy job at a time | 2 GiB strict: may wait long on this computer | |
| **OD-M3G-08** | T3? | 20 registered runs and 10 on the old gateway | 20 only | The 10 may explain the old failure |
| **OD-M3G-09** | Phones? | Two phones, own HTTPS gateway, private network, certificate A for Android, B for iPhone | Without phones: 13 checks NOT_TESTED, accepted by you in writing | See questions below |
| **OD-M3G-10** | D-C02? | Keep now; remove in the first release after the cutover | Remove now; keep for ever | Closes the question without a change |
| **OD-M3G-11** | C06-F-03? | Keep now; remove at the same time as D-C02 | Remove now | as above |
| **OD-M3G-12** | Product changes for M3G-N-02 (inbox) and M3G-N-04 (error log)? | None now. Decide when the numbers are there | Approve the log line now: one file, but a new commit and both gates on it | |
| **OD-M3G-13** | What may be reused, and what does the reviewer run? | `EVIDENCE_REUSE_MATRIX.csv`. Reviewer: own M2 and M3 gate, finance, one W1 to W3 round each, 5 T3 runs, isolation | Reviewer samples only | Critical rows would have one witness |
| **OD-M3G-14** | Docker and downloads? | You start Docker Desktop. The M1 and M2 gates may ask the npm registry, as they always did | No internet: M1 stage 2 cannot run | |

## Five questions only you can answer

1. Which phones and tablets do you have: system, browser, how many?
2. Is an iPhone available?
3. Which Wi-Fi or hotspot may be used, and may you open one port for private networks?
4. When do you have 60 to 90 minutes?
5. Must speed be a limit for this freeze, or a measurement?

## Text for your approval

> I approve OD-M3G-01 to OD-M3G-14 as recommended, with these changes: ____.
> Phones: ____. Network: ____. Date: ____.
> CP19 to CP21 and the combined author run may start after the independent review of this blueprint. No product change, commit, push, cutover, M3H or M4 work.

This text approves nothing until you send it.
