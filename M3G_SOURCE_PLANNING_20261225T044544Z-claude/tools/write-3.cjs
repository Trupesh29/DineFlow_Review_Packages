const f=require('fs');const P=process.argv[2];const w=(n,t)=>f.writeFileSync(`${P}/${n}`,t.trim()+'\n');
w('IMPLEMENTATION_AND_VERIFICATION_BLUEPRINT.md',`
# Plan

**M3G is verification. No product change, migration, contract change or new dependency is proposed.** M3A already says so: "Test and evidence work only".

The registry has no checkpoint numbers for M3G. CP19 to CP21 are my proposal.

\`\`\`
CP19 gates and T3  ->  CP20 load  ->  CP21 phones and decisions  ->  combined author run
\`\`\`

If nothing in the repository changes, the tested commit is the frozen one, \`74c0753\`. Then **each big gate runs once for the author and once for the reviewer**, not once per checkpoint.

## CP19: gates and T3

| Step | Work | Stop when |
|---|---|---|
| 1 | You start Docker Desktop. Read-only fingerprint of everything protected | Any difference from the freeze |
| 2 | Clean copy at the commit, 120 history files, two offline installs | A hash is wrong; something must be downloaded that you did not allow |
| 3 | Adapter with 11 rules, one test each, controls NG-01 to NG-07 | One rule cannot be met without changing a gate: ask you |
| 4 | **Cheap checks first:** M2 dry run, M2F upgrade alone, M1 stages 1 and 7 alone, the three M1 browser files | Any failure: diagnose before the long run |
| 5 | Whole M2 gate, profile \`full\`, M1 inside | Any stage fails |
| 6 | Whole M3 gate; map of 55 requirements; map of changed admission tests | A requirement without a check |
| 7 | T3, see below | |

**T3 (RAM-UPG-F01).** The failed request was the one at \`scenarios.ts:400\`. It came after several seconds without any request from the test program, while that program was also blocked by database calls. The test gateway of that day closed idle connections after 5 seconds.

There is a **lead**: in M3B CP01, with a gateway in a separate program, 25 of 150 such pauses gave \`ECONNRESET\`, and none of 150 with a longer limit. All my gateways since then have the longer limit. **It is not a proof:** in the arrangement of the failed run the same sweep found nothing.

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
| Adapter, load program, phone gateway, maps | Evidence package, folder \`tools\` |
| Repository | Nothing. A milestone record under \`docs/milestones/M3\` only if you want one (OD-M3G-02) |
| Throw-away copy, databases, containers | Removed at the end, by label |

**Way back:** nothing to undo in the repository. Own servers, volumes and networks carry the run's label and are removed by it.`);

w('RISK_AND_SCOPE.md',`
# Risk and scope

| Risk | Rank | Answer |
|---|---|---|
| A gate writes into a protected database | R1 | Adapter with refusal by default; controls first; fingerprint before and after |
| M2 passes on the wrong API | R1 | Only from a clean commit (NG-05) |
| The M2F upgrade stage fails after months without a fresh run | R2 | Run alone first |
| Low memory looks like a product fault. Now 1.1 to 1.8 GiB free of 11.7 | R2 | One heavy job at a time; memory log; close other programs |
| The load program is the slowest part | R2 | Its own delay is measured and reported |
| A phone sees a real order | R1 | Own database only |
| A port stays open | R2 | You remove the rule; last step of the checklist |
| T3 never fails again | R3 | Reported as not reproduced |
| Docker's connection to Windows stalls (old 504) | R2 | A failure stays a failure. The proxy line is kept |

## Limits for the computer

| | Before a heavy job | Stop during a job |
|---|---|---|
| Free memory | 2 GiB wanted, 1.5 GiB least | Under 0.7 GiB for 30 s |
| Processor | Under 70 % | None; high is normal under load |
| Free disk C / D / F | 8 / 5 / 10 GiB | The same |
| Other work | No repository edits, no second reviewer | |

Between 1.5 and 2 GiB a job may start, and the report says so. The computer itself is never filled up on purpose, and no other program is stopped by me.

## Not in M3G

Real cutover, hosting, TLS for the outside, M3H, M4, and removing anything from the accept request or the old order check.

## New observations of this planning

| Id | Rank | What | Proposal |
|---|---|---|---|
| M3G-N-01 | P3, tests | HTTPS test proxy has no route for live updates | Own gateway for phones; no change |
| M3G-N-02 | P3 | Order inbox asks every 4 s even when connected | Measure; decide after the numbers |
| M3G-N-03 | P4 | 40 guest starts a minute for one address, fixed in the code | Hosting decision |
| M3G-N-04 | P3 | Cause of unexpected server errors is not logged | Your decision, OD-M3G-12 |
| M3G-N-05 | P3, tests | M2 gate cannot pass in a clean copy without 120 untracked files | Copy them; no change |
| M3G-N-06 | P3, tests | M2G opens its test site on every network address | Adapter; no change |
| M3G-N-07 | P3, tests | M3 gate names 31 test ids of M3B, not the other M3 requirements. For 32 of the 55 frozen requirements it names no test. Their tests do run and are counted by file (\`GATE_INVENTORY_AND_COVERAGE.csv\`) | External map, MG-25 |

None is a P0, P1 or P2. All come from reading; none was seen at run time.`);

w('EXECUTION_SCHEDULE.md',`
# Time

Basis: earlier runs in the evidence. Marked ~ where I had to estimate.

| Part | Running | Preparing and checking | Your time |
|---|---|---|---|
| CP19 M2 with M1 | ~30 min | ~45 min | Start Docker |
| CP19 cheap checks first | ~10 min | | |
| CP19 M3 gate | 19 min | ~15 min | |
| CP19 T3, 30 runs | ~20 min | ~10 min | |
| CP20 load | ~100 min | ~45 min | |
| CP21 preparation | ~10 min | ~20 min | |
| CP21 phones | | | **60 to 90 min** |
| CP21 decisions, combined run, sealing | ~25 min | ~30 min | |
| **Author together** | **~3.5 h** | **~2.75 h** | |
| Independent review | ~1.75 h | ~1.5 h | Phones: watch, or repeat five steps |
| Freeze decision | | ~20 min | Reading |

**One failure in a long gate** costs 30 to 60 minutes more. I expect one or two, most likely in the adapter or in M2F upgrade. Sensible range for the author: 6 to 10 hours, over one or two days.

**Longest chain:** Docker, adapter, M2 gate, load, combined run. The phones hang only on CP19.

## Saved without losing cover

| Saving | About |
|---|---|
| M1 only inside M2 | 15 min, twice |
| T12, T1 to T8 and M2 widths counted from the M2 run | 10 min |
| Gates once instead of once per checkpoint, if nothing changes | 50 min for each further round |
| Cheap checks first | Up to 30 min for each early failure |
| Mutants and races of M3B to M3F not repeated, product unchanged | Hours |

Not saved: whole M2 and M3 gates, 20 T3 runs, three W1 runs, finance oracle, 13 phone checks.

Nothing runs at night or on its own without your word.`);

w('OWNER_DECISION_HANDOFF.md',`
# Decisions

| Id | Question | Recommendation | Other ways | Effect |
|---|---|---|---|---|
| **OD-M3G-01** | What belongs to M3G? | Three registered requirements, T12, widths, load as measurement, and the two old questions | Only the registry: load goes to M7 | Load is not registered; you make it part or not |
| **OD-M3G-02** | How is it cut? | CP19, CP20, CP21, one combined acceptance. **No commit if nothing changes**; the freeze is then a decision with evidence | A commit with a milestone record in \`docs/milestones/M3\` | A commit after the gates means the gates tested its parent. For documents only that is acceptable if you say so |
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
| **OD-M3G-13** | What may be reused, and what does the reviewer run? | \`EVIDENCE_REUSE_MATRIX.csv\`. Reviewer: own M2 and M3 gate, finance, one W1 to W3 round each, 5 T3 runs, isolation | Reviewer samples only | Critical rows would have one witness |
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

This text approves nothing until you send it.`);

const I=f.readFileSync('C:/Users/trupe/AppData/Local/Temp/claude/s/627585686553/scratchpad/m3ftools/inherited.md','utf8');
w('INHERITED_OBLIGATIONS.md',`
# Carried forward, unchanged

| Where | What |
|---|---|
| **M3G** | M3-REG-01, M3-REG-03 with M3-G-REG-04 (RAM-UPG-F01), M3-MAN-01 with PH01 to PH16, M3-T12, widths. By freeze note: load, memory, response times, polling, D-C02, C06-F-03 |
| **M3H** | No registry row. Plan wording: "Independent rerun and freeze review, preferably by Codex. The report states who reviewed and whether they also wrote the code" |
| **M4** | G05-REQ-11 |
| **CP03-F-03, real cutover** | Stop everything first, backup and restore, zero open visits, preflight. **Q01**: the order sequence exists, is set up right, may be used, stands at the right place, also after a restore. The M3D preflight does not notice a dropped sequence |
| **CP12-L-01** | Old staff pages must be reloaded, enforceably |
| **CP12-L-02** | A later cleanup must keep the keys of open visits and unsettled orders |
| **Hosting G03 and the separate G06** | TLS, least rights, sequence state. **CP12-F-03**: payments, ordering and accepting need a secure address. **CP12-F-04**: sign-in in production needs HTTPS |
| **Accepted P4** | C07-F-03, C06-F-04, C06-F-05, C08-F-01, C09-F-01, M3F-N-06, M3F-N-07 |
| **Not tested anywhere** | Firefox, Safari, real tablets |

Putting the sequence into a throw-away database in a test does not approve it for the real one. M3F stays internal and not deployable. Nothing in this list is closed by planning.

## Accepted behaviour M3G must not disturb

- One phone a visit; old ways in are closed; raw release reasons only in audit and on the credential.
- Order numbers from the database sequence, at least six digits, gaps allowed, never reset.
- Receipt numbers: six attempts, no migration.
- POS carts by account, restaurant and visit; unsettled orders are kept; no send with changed content.
- Failed sign-out stays locked, only "try again".
- 89 routes for nine kinds of people.
- Role colours and "No phone yet".`);
if(!/Q01/.test(I))throw new Error('inherited');

w('RESOURCE_RECONCILIATION.md',`
# Before and after

| | Before | After |
|---|---|---|
| Commit, tree, refs, tags | see \`evidence/provenance-before.txt\` | identical |
| Changed, staged | 0, 0 | 0, 0 |
| Untracked | 1,118, \`6944461c…\` | identical |
| Earlier M3 packages | 60, 9,925 entries, 9,923 exact | identical |
| Docker, databases | **NOT_RUN**: Docker Desktop was off and I left it off | NOT_RUN |

Written: only this package and helper files in my temporary folder. No repository file, database, container, firewall or network setting was touched. No test, build, migration, server or load was started.`);

w('INDEPENDENT_BLUEPRINT_HANDOFF.md',`
# For the independent reviewer

Please try to prove this plan wrong. Most useful first:

1. **The registry.** Are there really three M3G rows and 20 tests with the label M3G? Is T12 rightly included? Is it right that load has no row?
2. **The adapter table.** Is a way to a protected server missing? Look at \`verify-m1.mjs\`, everything in \`m2g\` and \`m2h\`, and the browser tests that call Docker themselves.
3. **"M2 fails in a clean copy":** \`resource-audit.mjs:104-116\` and the 120 files.
4. **"M2G tests the commit":** \`api-runtime.mjs:62-70\`.
5. **"One M2 run contains M1":** \`validateChildManifest\` in \`verify-m2.mjs\`.
6. **D-C02:** can a phone get "arrived" after a cutover with zero open visits? Follow the 30 minutes and the closed visit.
7. **C06-F-03:** the fields are part of the repeat check.
8. **The inbox:** does it really ask while connected?
9. **Limits in the workload table** that are only my proposal: are they too soft?
10. **T3:** does the wording claim more than the evidence?

Known weak points: request numbers are calculations; times on M3 code are estimates; Docker and database state were not read; the iPhone remark is an assumption.

Every gate, stage and frozen requirement: \`GATE_INVENTORY_AND_COVERAGE.csv\`.

Tools: \`tools/verify-index.mjs <package>\`, \`tools/packages-verify.mjs <out.json>\`. Both only read.`);

w('EXECUTIVE_RESULT.md',`
# M3G: analysis and blueprint

**M3G SOURCE ANALYSIS, REQUIREMENTS RECONCILIATION AND VERIFICATION BLUEPRINT COMPLETE — READY FOR INDEPENDENT BLUEPRINT REVIEW — NO IMPLEMENTATION AUTHORIZED**

Baseline \`74c0753\`. Everything at run time is NOT_RUN.

## Scope

**Three registered requirements:**

| Id | Priority | What |
|---|---|---|
| M3-REG-01 | P0 | M1, M2 and R04 suites pass |
| M3-REG-03 | P2 | The unexplained T3 failure is tested again, at least 20 times |
| M3-MAN-01 | P1 | 16 checks on real phones |

**Corrections to the freeze notes:**

- \`M3-G-REG-04\` is the T3 repeat. It is not a load test and not the M1/M2 gates.
- \`M3-PH12\` is one of 16 phone checks, not all of them.
- **Load has no M3 requirement.** Targets exist in the TRD as proposals. You decide.
- \`M3-T12\`, eight tables at once, also belongs here.

## Main results

1. **No product change is needed for M3G,** as far as the source shows.
2. **The old gates may not run as they are.** They write to shared servers. An adapter outside the repository solves it; no gate changes.
3. **M2 would fail in a clean copy** and would test old code on uncommitted changes. Both are planned for.
4. **One M2 run contains the whole M1 gate, T12 and T1 to T8.**
5. **T3 has a lead:** an idle connection closed by the old test gateway. Not proven.
6. **Events make the load, not polling.** One exception: the order inbox asks every 4 seconds without need.
7. **D-C02 and C06-F-03:** keep now, remove after the real cutover.

## Plan

| | What | Checks |
|---|---|---|
| CP19 | Gates, isolation, T3 | MG-01 to 07, 24, 25, 41 to 44 |
| CP20 | Load | MG-28 to 38 |
| CP21 | Phones, two decisions | MG-08 to 23, 39, 40 |
| Combined | Widths, finance, everything together | MG-26, 27 |

44 checks, 18 negative controls, 14 decisions. Author 6 to 10 hours, you 60 to 90 minutes with phones, reviewer about 3 hours.

## Limits of this analysis

Docker was off, so containers and databases were not read. All statements come from source and earlier evidence. The Software Engineering Intelligence Skill is not installed.`);
const run=(name,exit,result,out=null)=>JSON.stringify({base:'74c0753',environment:'Windows 11, Git Bash, Node 24, read-only',kind:'static inspection',name,exit,output:out,result});
f.writeFileSync(P+'/VERIFICATION_RUNS.jsonl',[
run('Git, tags, untracked files before',0,'as expected','evidence/provenance-before.txt'),
run('Docker inventory',1,'NOT_RUN: Docker Desktop not running; not started'),
run('60 earlier M3 packages against their indexes',0,'9,925 entries, 9,923 exact, 2 known','evidence/packages.json'),
run('registry: every M3G row and test',0,'3 requirements, 20 tests with label M3G','REQUIREMENTS_RECONCILIATION.csv'),
run('tag hash with ten common formats',0,'none matched; the right format was then found in an earlier tool and matches'),
run('search for the tag hash in all M3 packages',null,'over 120 s, moved to the background; replaced by a direct look at one tool'),
run('size of the local cache folder',null,'over 120 s; result not used'),
run('disk space by drive letter',1,'wrong path form; repeated correctly'),
run('memory and network addresses, together with a search for load tools',1,'values were read; the exit code came from a missing file'),
run('120 history files of the M2 gate: tracked, present, hash',0,'0 tracked, 120 present, 0 different'),
run('51 transactions: second connection inside',0,'none'),
run('words in old M1 and M2 browser files against the source',0,'no suspicious one; dynamic texts checked by eye'),
run('24 cited lines against the frozen files',0,'all match','SOURCE_AND_DEPENDENCY_MAP.md'),
run('CP01 idle-connection sweep read again',0,'25 of 150 and 0 of 150'),
run('60 earlier M3 packages again, after writing',0,'identical','evidence/packages-after.json'),
run('Git, tags, untracked files after',0,'identical','evidence/provenance-after.txt'),
].join('\n')+'\n');
