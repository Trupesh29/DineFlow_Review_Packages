// node docsC01.mjs  The documents of the stopped CP20-C01, from the result files.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { csv } from './csv.mjs'; const at = (f) => new URL(`../${f}`, import.meta.url); const T = (f) => readFileSync(at(f), 'utf8'); const J = (f) => JSON.parse(T(f)); const w = (f, t) => writeFileSync(at(f), t.trim() + '\n'); const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`; const table = (f, h, rows) => { for (const r of rows) if (r.length !== h.length) throw new Error(`${f} ${r}`); writeFileSync(at(f), [h, ...rows].map((r) => r.map(q).join(',')).join('\n') + '\n'); }; const R = 'F:/DineFlow-Review-Packages'; const pk = (s) => `${R}/${readdirSync(R).find((x) => x.startsWith(s))}`; const L = (r) => J(`evidence/load/${r}/report.json`); const rec = J('evidence/reconciliation.json'); const digest = T('evidence/candidate-digest.txt').trim(); const paths = T('candidate/paths.txt').trim().split('\n').slice(0, -1); const W8 = [1, 2, 3, 4, 5].map((i) => L(`W8-r${i}`)); const [F, H] = [L('FLOOD'), L('FLOODHELD')]; for (const r of W8) if (!r.ok) throw new Error('W8'); if (!F.ok || H.ok) throw new Error('floods'); const fh = H.rounds.map((r) => r.failedElsewhere.length); const old = [8, 17, 11, 14, 14];
writeFileSync(at('CANDIDATE_MANIFEST.json'), JSON.stringify({ status: 'NOT ACCEPTED: stopped at the C1 gate. Not placed in the repository, not committed anywhere', base: 'beb3b47b379e21687d1478543e3df8e6305237c8', baseTree: '689a3a2b7f87a32e811038a1ea355d4be40ea32a', digest, method: 'SHA-256 over "sha256Lf  path" lines, sorted by code point, joined by LF', patch: 'candidate/candidate.patch', files: paths.map((l) => { const [status, sha, path] = l.split(' '); return { status, path, sha256LfStart: sha }; }), missingFromTheApproved17: 'tests/e2e/m3g/billing-live.spec.ts: written, never run, kept in candidate/draft-not-run' }, null, 1) + '\n');
const plan = csv(readFileSync(`${pk('M3G_CP20_CORRECTION_PLANNING_')}/ACCEPTANCE_AND_NEGATIVE_CONTROL_LEDGER.csv`, 'utf8')); const V = 'AUTHOR_VERIFIED', PA = 'PARTIAL', N = 'NOT_RUN'; const st = { 'A-1': [V, 'evidence/A/green-2.log'], 'A-2': [V, 'evidence/A/green-2.log'], 'A-3': [V, 'evidence/A/green-2.log'], 'A-4': [V, 'evidence/A/green-2.log'], 'A-5': [PA, 'evidence/A/green-2.log', 'Reload after an action at once, no older bill afterwards: yes. Real payment during a stream in a browser: not run'], 'A-6': [V, 'evidence/A/green-2.log'], 'A-7': [V, 'evidence/A/green-2.log'], 'A-8': [N, '', 'Stopped before'], 'A-9': [N, '', 'Tools ready, not run'], 'A-10': [V, 'evidence/A/planted.json'], 'A-11': [V, 'evidence/A/planted-3.json'], 'B-1': [PA, 'evidence/B/green-6.json', '0, 1, 50, 51, 123, 200 and 201 bills. 9,000 not run'], 'B-2': [V, 'evidence/B/green-6.json'], 'B-3': [PA, 'evidence/B/green-6.json', 'Equal to the old row-by-row sum. T1 to T8 not run'], 'B-4': [V, 'evidence/B/green-6.json', 'The old version answered 500 for a wrong status'], 'B-5': [V, 'evidence/B/green-6.json'], 'B-6': [PA, 'evidence/B/operations-all.log', 'In the page tests. Print and real browser not run'], 'B-7': [PA, 'evidence/B/operations-all.log', 'New page with old server: yes. Old page with new server: only the answers it gets were tested, not the page itself'], 'B-8': [N, '', 'Measurement written, not run'], 'B-9': [V, 'evidence/B/planted-server.json'], 'B-10': [V, 'evidence/B/planted-page.json', 'The first form of my test missed it; corrected'], 'C-1': [V, 'evidence/load/W8-r1; evidence/load/W8-r2; evidence/load/W8-r3; evidence/load/W8-r4; evidence/load/W8-r5'], 'C-2': [V, 'evidence/C/green-visit-lock-2.json'], 'C-3': [PA, 'evidence/C/green-visit-lock-2.json', 'Orders, accept, guest request, checkout, three ways of paying. Finalise, Start Ordering and release not run'], 'C-4': ['FAILED: STOP', 'evidence/load/FLOOD; evidence/load/FLOODHELD', `Flood alone: nobody else failed. Flood while the visit is held: ${fh.join(', ')} of 160 others failed`], 'C-5': [N, '', 'Same key works on the server; the pages were not tested'], 'C-6': [N, '', 'Three of the files ran after C1 and passed; the rest not'], 'C-7': [V, 'evidence/C/planted-no-lock-limit.json'], 'C-8': [V, 'evidence/C/planted.json'], 'D-1': [V, 'evidence/C/green-filter.log'], 'D-2': [V, 'evidence/C/green-filter.log'], 'D-3': [V, 'evidence/C/green-filter.log'], 'D-4': [V, 'evidence/C/planted.json'] };
const rows = plan.map((r) => { const v = Object.values(r); const s = st[v[0]] ?? [N, '', 'Stopped before']; for (const e of (s[1] || '').split('; ').filter(Boolean)) if (!existsSync(at(e))) throw new Error(e); return [...v.slice(0, 5), s[0], s[1], s[2] ?? '']; }); const cp20 = csv(readFileSync(`${pk('M3G_CP20_AUTHOR_')}/ACCEPTANCE_LEDGER.csv`, 'utf8')).map((r) => { const v = Object.values(r); return [v[0], 'M3G check', v[1], v[2], v[4], v[7], '', 'As in CP20, for the version beb3b47. A changed product needs a new run' + (v[0] === 'MG-35' ? '. Stays CONDITIONAL: W8 passes with the correction, the harder probe does not' : '')]; }); table('REQUIREMENTS_ACCEPTANCE_LEDGER.csv', ['Id', 'Kind', 'Belongs to', 'What', 'Passes when', 'Status', 'Evidence', 'Note'], [...rows, ...cp20]); const n = {}; for (const r of rows) n[r[5]] = (n[r[5]] ?? 0) + 1; console.log(n, cp20.length);
const planted = [...['planted', 'planted-3'].flatMap((f) => J(`evidence/A/${f}.json`).map((x) => ['A', x, `evidence/A/${f}.json`])), ...['planted-server', 'planted-page'].flatMap((f) => J(`evidence/B/${f}.json`).map((x) => ['B', x, `evidence/B/${f}.json`])), ...J('evidence/C/planted.json').map((x) => ['C and D', x, 'evidence/C/planted.json'])]; table('NEGATIVE_CONTROL_LEDGER.csv', ['Part', 'Planted fault', 'Result', 'Tests that failed', 'File put back', 'Evidence'], planted.map(([p, x, e]) => { const lock = x.name === 'no limit for waiting on a lock'; const hang = !x.caught && !lock; return [p, x.name, lock ? 'caught: 5 of 5 tests fail' : hang ? 'caught: the tests never end' : 'caught', lock ? 5 : x.failed.length, x.restored, lock ? 'evidence/C/planted-no-lock-limit.json' : e]; }));
const led = (id) => { const o = J(`evidence/load/oracle/${id}.json`); return [id, o.at, o.totals.orders, o.totals.accepted, o.totals.visits, o.totals.payable, o.totals.paid, Object.keys(o.wrong).length, o.ok ? 'RIGHT' : 'WRONG']; }; const runs = ['W8-r1', 'W8-r2', 'W8-r3', 'W8-r4', 'W8-r5', 'FLOOD', 'FLOODHELD']; table('FINANCIAL_ORACLE_LEDGER.csv', ['Run', 'Checked after the end', 'Orders', 'Accepted', 'Visits', 'Payable, paise', 'Paid, paise', 'Wrong', 'Result'], runs.map(led)); const ex = T('evidence/load/execution.jsonl').trim().split('\n').map((x) => JSON.parse(x)); table('WORKLOAD_EXECUTION_LEDGER.csv', ['Id', 'Status', 'Start (UTC)', 'End (UTC)', 'Exit', 'Note'], [...runs.map((r) => { const e = ex.find((x) => x.run === r); return [r, r === 'FLOODHELD' ? 'FAILED: STOP' : V, e.started, e.ended, e.exit, r.startsWith('W8') ? 'Same workload as in CP20, stricter rules' : r === 'FLOOD' ? '60 orders at once from one phone, five times' : 'The same while another connection holds the visit for 5 s, five times']; }), ...['W0', 'W1 × 3', 'W2 × 5', 'W3 × 5', 'W4', 'W5', 'W6', 'W7 (T3)', 'W9', 'Polling', 'Bill history size'].map((x) => [x, N, '', '', '', 'Stopped before'])]); table('PERFORMANCE_RESULTS.csv', ['Run', 'Others: answers', 'Others: failed', 'Others p50 ms', 'Others p95 ms (few values)', 'Others slowest ms', 'On the busy visit'], [...W8.map((r, i) => [`W8 round ${i + 1}`, Object.values(r.others).reduce((a, b) => a + b, 0), r.failedElsewhere.length, r.othersMs.p50, r.othersMs.p95few, r.othersMs.max, JSON.stringify(r.held)]), ...[['FLOOD', F], ['FLOODHELD', H]].flatMap(([n0, r]) => r.rounds.map((x) => [`${n0} round ${x.round}`, x.othersMs.n, x.failedElsewhere.length, x.othersMs.p50, x.othersMs.p95few, x.othersMs.max, JSON.stringify(x.flood)]))]);
const max = (l) => Math.max(...l); const gate = `| Probe | Rounds | Others that failed | Slowest answer to others |
|---|---|---|---|
| W8: 12 changes on a visit locked for 5 s | 5 | **none** (CP20: ${old.join(', ')}) | ${(max(W8.map((r) => r.othersMs.max)) / 1000).toFixed(1)} s |
| 60 orders at once from one phone | 5 | **none** of 800 | ${(max(F.rounds.map((r) => r.othersMs.max)) / 1000).toFixed(1)} s |
| The same 60 orders, and the visit is held for 5 s | 5 | **${fh.join(', ')}** of 160 each | ${(max(H.rounds.map((r) => r.othersMs.max)) / 1000).toFixed(1)} s |`;
w('W8_C1_STOP_GATE.md', `# The stop gate for part C1

${gate}

**Result: STOP.** Your rule: if requests that have nothing to do with the busy visit fail, no further step. They do in the third probe.

## Why

- C1 ends each wait after 2 s. That frees the connections for twelve changes, but not for sixty: the next ten take the free connections at once and wait 2 s too.
- Everybody else stands behind them and gives up after 3 s. All ${H.failedElsewhere} disturbed requests have the same cause in the new log: \`DB_POOL_TIMEOUT\`.
- Without a held visit, sixty orders are finished in under 1 s, so nobody waits too long.

## What stayed right

- Books right after all seven runs. As many orders as answers; the same key gave one order.
- Every failed request left exactly one cause line (${T('evidence/C/cause-lines-FLOODHELD.jsonl').trim().split('\n').length} of ${T('evidence/C/cause-lines-FLOODHELD.jsonl').trim().split('\n').length} in the third probe).

## How likely is the third probe

It needs both at once: one phone that sends 60 orders in the same moment, which the page cannot do, and something that holds this visit for seconds. In CP20's normal service the longest wait for a connection was 58 ms. So it is an attack or a fault, not daily work. **That is a reason for your decision, not for me to pass the gate.**

## Limits of the third probe

- The load program does not repeat failed work of cooks and waiters, so some dishes stayed open at the end ("came to rest: no"). Three simulated phones showed nothing after a failed read; the real page repeats it. Both are properties of my program.
- The old version was not put through the two 60-order probes. In the test with twelve changes it got stuck completely (\`evidence/C/red-visit-lock.json\`).`);
w('C2_PLANNING_HANDOFF.md', `# C2: your decision

Nothing of this is built.

| Option | Third probe | Size | Against |
|---|---|---|---|
| **C2-a. One phone may have at most 3 changes under way at a time; a further one is refused at once (429)** — recommended | Should pass: 3 connections at most, 7 stay free | Small: one check before the database is asked, one test file | Only phones. Signed-in staff are trusted |
| C2-b. At most 3 changes at a time for each visit, whoever sends them | Should pass, staff included | Larger: about 34 places lock a visit, and many requests do not name it | More risk in money and order paths |
| C2-c. Changes may use at most 6 of the 10 connections | Reads yes. **Changes at other tables would still fail** | Small | Does not solve it |
| C2-d. No C2: accept C1 as it is | Fails, as measured | None | A known limit: one manipulated phone can disturb staff for some seconds if a visit is held at the same time |

"Should pass" is my conclusion from the design. The same probe has to prove it.

## C2-a in detail

- Counted for each phone credential, in memory, before the first database question. The count falls when the answer is sent, also after an error.
- The page sends one order at a time, and at most a service request beside it. So guests never notice the limit.
- 429 is a clear "not accepted": the cart stays as it is, nothing is sent again by itself.
- **It does not replace** a general limit on requests for each address. That belongs to hosting.
- Files: a small new file beside the guest guard, the guard itself, one new test file, its name in \`apps/api/package.json\`.

## Time

| Step | My time |
|---|---|
| C2-a with tests and all three probes | 45 to 80 min |
| What was left when I stopped: browser test, load program check, bill history size | 40 to 70 min |
| W0 to W9 | 1 h 50 to 2 h 30 |
| Full gates (M2 with M1, M3, R04) | 55 to 80 min |
| Place the candidate, seal | 20 to 30 min |`);
w('PER_PART_RED_GREEN_AND_CONTROLS.md', `# Each part: red first, then green

| Part | Old version | Corrected version | Planted faults |
|---|---|---|---|
| A | 3 of 15 tests fail | 15 of 15; all 192 page tests | 7 caught |
| B, server | 32 of 34 fail | 34 of 34, also between other test files | 4 caught |
| B, page | tests need the new calls | 7 of 7 | 3 caught |
| C1 | 5 of 5 fail; the application gets stuck | 5 of 5 | 1 caught |
| D | 14 of 21 fail | 21 of 21 | 4 caught |

- **A, on the old version:** during 30 s of steady events the bill list never changed once. New finding: an event during the first load of a list was lost for good. Corrected too.
- **A, beyond the plan:** a request that hangs for more than 10 s no longer blocks newer ones, and a reconnect always starts afresh.
- **C1:** the lock time-out always arrives as PostgreSQL code 55P03, the full pool with one fixed message (\`evidence/C/error-shapes.json\`). Only these two become a named 503.
- The limit is set for the whole pool, not for each transaction. Every connection of the application has it from the start, so nothing can leak, and other programs are not affected. There are about 40 transactions in the code; one setting is safer than 40.
- 12 of the 15 tests of A and 7 of 21 of D also pass on the old version. They guard what must stay.`);
w('BILL_HISTORY_AGGREGATE_AND_COMPATIBILITY.md', `# Bills in pages

- \`view=active\`: up to 200, then "Load more open bills". \`view=history\`: 50 at a time, "Load older bills". Order: last change, then id.
- **Totals** come from the database (\`sum\` and \`count\` in paise). Equal to the old sum row by row, with reversed, uncertain and failed payments.
- **The page no longer adds up "collected" itself.** A planted fault with the old way shows the wrong amount and is caught.
- **Bills that change while someone pages:** none twice, none lost after the reload that the event causes. The changed bill moves to the front.
- **Old pages (your decisions):** the old request is complete up to 200 settled bills. Above that: 409, "Please reload the page". The first limit, 50, would have made an existing access test fail, because the test files share one database.
- A wrong \`status\` now gets 400. It was a 500.
- No index, no migration. Size and query plan with 9,000 to 50,000 bills: **NOT_RUN**.
- An old page in a real browser against the new server: **NOT_RUN**.`);
w('REALTIME_BROWSER_AND_HARNESS_PARITY.md', `# Real browser and load program

- The load program now uses the product's own \`coalescedRefresh.ts\` and the same query library, asks for the new views and repeats failed reads as the pages do.
- Real pages for cashier, manager, waiter and kitchen, with the browser's own network times, are prepared.
- **Comparison with a real browser: NOT_RUN. W2: NOT_RUN.** So the 10 s target is not proven for the corrected version.
- The browser test \`billing-live.spec.ts\` is written and was never run. It is not part of the patch.`);
w('LOGGING_SECURITY.md', `# Error log

- One line \`api.unexpected_error\` for each answer of 500 or above: request id, method, route pattern, reason from a fixed list, error class and code, up to five places in our own code.
- Never: the text of the error, address, query, body, cookie, names or notes. Tested with planted secrets.
- Refusals (4xx) write nothing. A log that cannot be written does not change the answer.
- In the gate: 55 and 578 failed requests, 55 and 578 lines.

Example, request id removed:

\`\`\`json
${T('evidence/C/cause-lines-FLOODHELD.jsonl').split('\n')[0]}
\`\`\``);
w('FULL_REGRESSION_AND_CROSS_VERSION.md', `# Regression

| Check | Status |
|---|---|
| All page tests of the staff application (192) | passed, before C1 and D, which do not touch pages |
| Eight existing API test files: billing, access, request keys, POS, live events | 70 of 71 before the limit of 200. The one failure led to your second decision; that file and two others passed afterwards |
| Type check and lint of the changed parts, build | passed |
| All API tests in both orders, guest application, browser tests | **NOT_RUN** |
| M1, M2, M3, R04 on committed code; T1 to T8 | **NOT_RUN** |

No existing test was changed.`);
w('WATCHDOG_VALIDATION.md', `# Memory watchdog

Same files as in CP20. The validation (\`evidence/watchdog/validation-1.log\`) passed 18 of 21 checks. Then it looked for a process 1.8 s after its start, which was not up yet because the computer was busy, and ended. The last three checks, about the death of the watchdog itself, **did not run here**. They passed in CP20 with the same files.

In the seven counted runs: least free memory ${Math.min(...runs.map((r) => J(`evidence/watchdog/${r}/result.json`).minGiB))} GiB, longest gap ${max(runs.map((r) => J(`evidence/watchdog/${r}/result.json`).longestGapMs))} ms, nothing left behind. No processor limit.`);
w('FAILURE_AND_RETRY_PROVENANCE.md', `# What failed on the way

| What | Then |
|---|---|
| Third 60-order probe | **Not repeated. Stop** |
| Existing access test got "please reload" | Asked you; limit 200 |
| My query rules refused a missing field | Rules simplified (\`evidence/B/green-1\`, \`green-2\`) |
| My test for "collected" missed the planted fault | The pretend server now answers later; fault caught |
| My clean-up in the bill test hit a rule of the database | Order corrected (\`evidence/B/green-5\`, \`green-6\`) |
| Planted faults that make the tests run for ever | Counted as caught. Leftover processes of mine were stopped |
| \`clear\` in the reload helper had no effect of its own | Removed |

No test was weakened, no time limit raised.`);
w('FINDINGS_AND_DECISIONS.md', `# Findings

| Finding | State |
|---|---|
| M3G-N-13, P2 | Corrected in the copy, proven by tests. **W2 not run** |
| M3G-N-14, P2 | Corrected in the copy, proven by tests. **Large history not measured** |
| M3G-N-15, P2 | **Better, not closed.** W8 is clean; the hardest probe fails |
| M3G-N-04, P3 | Corrected in the copy, proven by tests |
| Event lost during the first load | New, old fault. Corrected with A |

# Decisions during the work

${T('evidence/owner-decisions-during-work.txt').trim().split('\n').map((l) => `- ${l}`).join('\n')}`);
w('OWNER_DECISIONS.md', `# Now to decide

1. **C2:** a, b, c or d in \`C2_PLANNING_HANDOFF.md\`. I recommend C2-a.
2. **If C2-d:** may W8 and the plain 60-order probe count as the gate, with the third probe as a known limit?

Your ten decisions of the order and three during the work stay as they are (\`FINDINGS_AND_DECISIONS.md\`).`);
w('SOURCE_CHANGE_AND_TREE_PROOF.md', `# The change

Base \`beb3b47\`. **Not in the repository, not committed, not even in a copy.** The patch applies to the base without conflict: \`candidate/candidate.patch\`. Digest \`${digest}\`, the same before and after the gate.

\`\`\`
${paths.join('\n')}
\`\`\`

16 of the 17 approved paths. Missing: the browser test. Schema, migrations, lockfile, versions and pool size: unchanged.`);
w('RESOURCE_RECONCILIATION.md', `# Before and after

| Check | Result |
|---|---|
${Object.entries(rec.checks).map(([k, v]) => `| ${k} | ${v ? 'yes' : '**NO**'} |`).join('\n')}

Protected tables: ${rec.protectedTables}. Earlier packages: ${rec.m3Packages}, ${rec.m3IndexedFiles} files, ${rec.m3Exact} exact, 2 known.

**The one NO:** containers, a network and a port of \`F:\\DataObservability\` were started and stopped by someone else meanwhile (\`evidence/resource-diff.json\`). Everything of DineFlow is the same. My own server, volume and network are removed. The throw-away copy with the candidate is kept for C2.`);
w('EVIDENCE_INTEGRITY_REVIEW.md', `# Evidence check

- Everything is AUTHOR_VERIFIED; nobody else has checked it.
- Folders \`dev-…\` are trials and do not count.
- API logs are not in the package; the cause lines are, without request ids.
- This folder was renamed at the end to show that the result is conditional. Paths inside logs show the first name.
- Line ends: the patch and all hashes use LF. The repository has both kinds.
- The Software Engineering Intelligence Skill is not installed and was not used.`);
const inh = readFileSync(`${pk('M3G_CP20_CORRECTION_PLANNING_')}/INHERITED_OBLIGATIONS.md`, 'utf8'); w('INHERITED_OBLIGATIONS.md', inh.replace(/\nPlan B makes[\s\S]*$/, '\nCP12-L-01 stays: old open pages must go away at the real cutover. With more than 200 settled bills they now ask for a reload themselves.'));
w('INDEPENDENT_REVIEW_HANDOFF.md', `# For the reviewer

1. \`W8_C1_STOP_GATE.md\`: is the third probe a fair reading of the order? Is the stop right?
2. \`C2_PLANNING_HANDOFF.md\`: does C2-a cover the probe?
3. The patch: \`coalescedRefresh.ts\` (rules and time limit), \`getBills\` with cursor and old request, the filter.
4. The lock limit for the whole pool and not for each transaction.
5. Everything marked NOT_RUN in \`REQUIREMENTS_ACCEPTANCE_LEDGER.csv\`.`);
w('VERIFICATION_RUNS.jsonl', [...['A/red-baseline-final-tests.log', 'A/green-2.log', 'B/red-baseline.json', 'B/green-6.json', 'B/existing.json', 'B/operations-all.log', 'C/red-visit-lock.json', 'C/green-visit-lock-2.json', 'C/planted-no-lock-limit.json', 'C/red-filter.log', 'C/green-filter.log'].map((f) => { const p = `evidence/${f}`; const t = T(p).replace(/\x1b\[[0-9;]*m/g, ''); const c = f.endsWith('.json') ? JSON.parse(t).total : { summary: /^\s*Tests\s+(.+)$/m.exec(t)?.[1] }; return { kind: 'tests', evidence: p, ...c, expectedToFail: /red|planted/.test(f) }; }), ...ex.map((e) => ({ kind: 'counted run', ...e }))].map((x) => JSON.stringify(x)).join('\n'));
w('EXECUTIVE_RESULT.md', `# M3G CP20-C01: stopped at the gate for part C1

**M3G CP20-C01 CONDITIONAL — C2 ARCHITECTURE DECISION REQUIRED**

A, B, C1 and D are built and tested in the throw-away copy. The gate for C1 stopped the work as you ordered.

${gate}

| Part | State |
|---|---|
| A, one reload at a time | Works in tests. W2 not run |
| B, bills in pages | Works in tests; totals equal to the paisa. Large history not measured |
| C1, lock limit | W8 clean, no longer stuck. **Not enough for the hardest probe** |
| D, error log | Works, and explained the failure at once |

Of 40 planned checks: ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}.

**Not run:** W0 to W6, W9, polling, the full gates, T1 to T8, real browser. Nothing was placed in the repository; it is unchanged at \`beb3b47\`. NON-DEPLOYABLE. CP21 has not begun.`);
