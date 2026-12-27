// node docs20.mjs  All documents and ledgers of CP20, from the result files.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { csv } from './csv.mjs'; const at = (f) => new URL(`../${f}`, import.meta.url); const J = (f) => JSON.parse(readFileSync(at(f), 'utf8')); const L = (r) => J(`evidence/load/${r}/report.json`); const w = (f, t) => writeFileSync(at(f), t.trim() + '\n'); const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`; const table = (f, h, rows) => { for (const r of rows) if (r.length !== h.length) throw new Error(`${f}: ${r}`); writeFileSync(at(f), [h, ...rows].map((r) => r.map(q).join(',')).join('\n') + '\n'); console.log(f, rows.length); };
const R = 'F:/DineFlow-Review-Packages'; const dirs = readdirSync(R); const pk = (s) => `${R}/${dirs.find((x) => x.startsWith(s))}`; const plan = pk('M3G_SOURCE_PLANNING_'); const jl = (f) => readFileSync(at(f), 'utf8').trim().split('\n').map((x) => JSON.parse(x)); const runs = jl('evidence/load/execution.jsonl'); const good = Object.fromEntries(runs.filter((r) => r.exit === 0).map((r) => [r.run, r])); const fig = J('evidence/load/figures.json'), hist = J('evidence/load/diagnosis/bills-history/history.json'), rec = J('evidence/reconciliation.json'), ng = J('evidence/controls/NG-11.json'); if (!ng.ok) throw new Error('NG-11');
const p95 = (x) => x.p95 ?? (x.p95few === undefined || x.p95few === null ? '' : `${x.p95few} (fewer than 400 values)`); const names = { W0: ['W0'], W1: [1, 2, 3].map((i) => `W1-r${i}`), W2: [1, 2, 3, 4, 5].map((i) => `W2-r${i}`), W3: [1, 2, 3, 4, 5].map((i) => `W3-r${i}`), W4: ['W4'], W5: ['W5'], W6: ['W6'], W8: [1, 2, 3, 4, 5].map((i) => `W8-r${i}`), W9: ['W9'] }; const every = [...Object.values(names).flat(), 'POLL']; for (const r of every) { if (!good[r] || !L(r).ok) throw new Error(`${r} is not finished`); if (!J(`evidence/load/oracle/${r}.json`).ok) throw new Error(`books ${r}`); if (!existsSync(at(`evidence/watchdog/${r}/result.json`))) throw new Error(r); }
const wr = csv(readFileSync(`${plan}/WORKLOAD_AND_THRESHOLDS.csv`, 'utf8')); const slow = [1, 2, 3, 4, 5].map((i) => fig.menus[i - 1]); const s = (ms) => (ms / 1000).toFixed(1);
const res = { W0: 'Reference taken', W1: 'All hard rules and all targets met in three rounds. The uncounted end took 13 to 18 s and not 1 min: the program ends when everything is at rest', W2: `All hard rules met. Menus right after ${s(Math.min(...slow.map((x) => x.menusRightAfterMs)))} to ${s(Math.max(...slow.map((x) => x.menusRightAfterMs)))} s: target met. TARGET MISSED: the slowest answer took ${s(Math.min(...slow.map((x) => x.slowestAnswerMs)))} to ${s(Math.max(...slow.map((x) => x.slowestAnswerMs)))} s, wanted 10 s`, W3: `Hard rules met; everybody back after ${s(Math.min(...names.W3.map((r) => L(r).allBackMs)))} to ${s(Math.max(...names.W3.map((r) => L(r).allBackMs)))} s, wanted 10 s`, W4: 'Hard rules met: 24 payments, 24 receipts, nothing on old phones', W5: `All targets met: memory ${L('W5').memory.after5min} MiB after 5 min, ${L('W5').memory.end} MiB at the end`, W6: `Under 500 ms up to 300 clients (reads p95 ${L('W6').steps[3].reads.p95} ms); with 400 clients ${L('W6').steps[4].reads.p95} ms. No 5xx`, W8: 'Nothing half written, normal again after about 1 s. While the visit was locked, 8 to 17 requests a round got a 500, also from other tables and screens', W9: `Hard rules and W1 targets met. The limit of 256 MiB is on the JavaScript heap: the whole API process used up to ${L('W9').api.rssMax} MiB` };
table('WORKLOAD_EXECUTION_LEDGER.csv', ['Id', 'Name', 'Planned length', 'Planned rounds', 'Runs that count', 'Command', 'First start (UTC)', 'Last end (UTC)', 'Exit codes', 'Books', 'Fixture', 'Checks', 'Controls', 'Status', 'Result', 'Evidence'], wr.map((r) => { const id = r.Id; if (id === 'W7') return [id, r.Name, r.Length, r.Rounds, '30 (20 and 10), in CP19', 'see the CP19 package', '', '', '', '', 'isolated copies', 'MG-04, MG-06', '', 'AUTHOR_VERIFIED (inherited from CP19, not repeated)', 'See MG-04 and MG-06', `${dirs.find((x) => x.startsWith('M3G_CP19_2026'))}: evidence/t3`]; const n = names[id]; return [id, r.Name, r.Length, r.Rounds, n.length, good[n[0]].command + (n.length > 1 ? ` … ${n.length}` : ''), good[n[0]].started, good[n.at(-1)].ended, n.map((x) => good[x].exit).join(' '), n.map((x) => (good[x].books === 0 ? 'right' : 'WRONG')).join(' '), 'own copy of the Ramanam seed in the own server; extra tables only there', { W0: 'MG-28', W1: 'MG-29', W2: 'MG-30', W3: 'MG-31', W4: 'MG-32', W5: 'MG-33', W6: 'MG-34', W8: 'MG-35', W9: 'MG-37' }[id] + ', MG-38', { W1: 'NG-12, NG-13, NG-14', W3: 'NG-15' }[id] ?? 'NG-11', id === 'W2' ? 'AUTHOR_VERIFIED; one speed target MISSED' : 'AUTHOR_VERIFIED', res[id], n.map((x) => `evidence/load/${x}`).join('; ')]; }));
table('PERFORMANCE_RESULTS.csv', ['Run', 'Clients', 'Counted minutes', 'Requests a minute', 'Orders offered', 'Orders sent', 'Reads n', 'Reads p50 ms', 'Reads p95 ms', 'Reads p99 ms', 'Reads max ms', 'Writes n', 'Writes p50 ms', 'Writes p95 ms', 'Writes max ms', 'Change to screen n', 'Change to screen p95 ms', 'Change to screen max ms', 'Refused by name', '5xx', 'Pool in use, most', 'Pool waiting, most', 'Pool wait ms, most', 'Lock waits', 'Deadlocks', 'Waiting events, most', 'Oldest event s', 'API MiB start', 'API MiB end', 'CPU mean %', 'Free GiB, least', 'Targets'], every.map((id) => { const r = L(id); return [id, r.clients, r.minutes, r.requests.perMinute, r.offeredOrders ?? '', r.ordersSent ?? '', r.latency.reads.n, r.latency.reads.p50, p95(r.latency.reads), r.latency.reads.p99 ?? '', r.latency.reads.max, r.latency.writes.n, r.latency.writes.p50, p95(r.latency.writes), r.latency.writes.max, r.changeToScreen.n, p95(r.changeToScreen), r.changeToScreen.max, Object.entries(r.requests.refused).map(([k, v]) => `${k}: ${v}`).join('; '), r.answersOf5xx ?? 0, r.api.poolMax, r.api.poolWaitingMax, r.api.waitMax, r.database.lockWaitsMax, r.database.deadlocks, r.database.backlogMax, r.database.oldestEventMax, r.api.rssStart, r.api.rssEnd, r.computer.cpuMean, J(`evidence/watchdog/${id}/result.json`).minGiB, r.targets ? Object.entries(r.targets).map(([k, v]) => `${k}: ${v ? 'met' : 'MISSED'}`).join('; ') : 'none']; }));
table('FINANCIAL_ORACLE_LEDGER.csv', ['Run', 'Asked again after the end by a separate process', 'Orders', 'Accepted', 'Visits', 'Bills', 'Settled bills', 'Payable, paise', 'Paid, paise', 'Payments', 'Receipts', 'Questions', 'Wrong', 'Result', 'Evidence'], [...every.map((r) => [r, J(`evidence/load/oracle/${r}.json`), `evidence/load/oracle/${r}.json`]), ['W2-r3, stopped by the watchdog', J('evidence/failed/W2-r3-aborted/W2-r3.json'), 'evidence/failed/W2-r3-aborted/W2-r3.json'], ['W3-r1, first try', J('evidence/failed/W3-r1-double-press/W3-r1.json'), 'evidence/failed/W3-r1-double-press/W3-r1.json'], ['W4, first try', J('evidence/failed/W4-closing-race/W4.json'), 'evidence/failed/W4-closing-race/W4.json']].map(([n, o, e]) => [n, o.at, o.totals.orders, o.totals.accepted, o.totals.visits, o.totals.bills, o.totals.settled, o.totals.payable, o.totals.paid, o.totals.payments, o.totals.receipts, o.questions, Object.keys(o.wrong).length, o.ok ? 'RIGHT' : 'WRONG', e]));
table('RESOURCE_TELEMETRY.csv', ['Run', 'Watchdog', 'Seconds', 'Readings', 'Longest gap ms', 'Least free GiB', 'Left behind', 'Free memory every 250 ms', 'API every second', 'Database and computer every 5 s', 'Server container every 30 s'], every.map((r) => { const x = J(`evidence/watchdog/${r}/result.json`); return [r, x.status, x.seconds, x.readings, x.longestGapMs, x.minGiB, x.leftBehind.length, `evidence/watchdog/${r}/memory.csv`, `evidence/load/${r}/probe.jsonl`, `evidence/load/${r}/samples.jsonl`, existsSync(at(`evidence/load/${r}/postgres.csv`)) ? `evidence/load/${r}/postgres.csv` : '']; }));
const c4 = csv(readFileSync(`${pk('M3G_CP19_C04_')}/ACCEPTANCE_LEDGER.csv`, 'utf8')); const mine = { 'MG-28': ['AUTHOR_VERIFIED', 'evidence/load/W0', res.W0], 'MG-29': ['AUTHOR_VERIFIED', names.W1.map((r) => `evidence/load/${r}`).join('; '), res.W1], 'MG-30': ['AUTHOR_VERIFIED', names.W2.map((r) => `evidence/load/${r}`).join('; '), `The limit of this check is met. ${res.W2}: finding M3G-N-13`], 'MG-31': ['AUTHOR_VERIFIED', names.W3.map((r) => `evidence/load/${r}`).join('; '), res.W3], 'MG-32': ['AUTHOR_VERIFIED', 'evidence/load/W4', res.W4], 'MG-33': ['AUTHOR_VERIFIED', 'evidence/load/W5', res.W5], 'MG-34': ['AUTHOR_VERIFIED', 'evidence/load/W6', res.W6], 'MG-35': ['CONDITIONAL', names.W8.map((r) => `evidence/load/${r}`).join('; '), `${res.W8}. "Known answers" is open: the answer is a general 500 (INTERNAL_ERROR), and the log gives no cause. Owner decides, M3G-N-15`], 'MG-36': ['AUTHOR_VERIFIED', 'evidence/load/POLL/polling.json', 'Twelve real pages for 5 min, each row within 10 %'], 'MG-37': ['AUTHOR_VERIFIED', 'evidence/load/W9; evidence/load/W9-server-limit.txt', res.W9], 'MG-38': ['AUTHOR_VERIFIED', 'evidence/load/oracle', 'After every run, also after the three that did not count'] };
const led = c4.map((r) => { const m = mine[r.Check]; const v = Object.values(r); if (!m) return v; for (const e of m[1].split('; ')) if (!existsSync(at(e))) throw new Error(`${r.Check} ${e}`); return [...v.slice(0, 7), ...m]; }); if (led.length !== 44) throw new Error('44'); table('ACCEPTANCE_LEDGER.csv', Object.keys(c4[0]), led); const count = {}; for (const r of led) count[r[7]] = (count[r[7]] ?? 0) + 1; console.log(count);
const c19 = csv(readFileSync(`${pk('M3G_CP19_2026')}/NEGATIVE_CONTROL_LEDGER.csv`, 'utf8')); const nc = { 'NG-11': ['evidence/controls/NG-11.json', `Order deleted: ${ng.orderDeleted.join(', ')}. Order gone with everything: ${ng.orderDeletedWithEverything.join(', ')}. Payment doubled: ${ng.paymentDoubled.join(', ')}. One paisa more: ${ng.onePaisa.join(', ')}; on a cash payment alone the database refuses it. The first form of the books check missed the deleted order; corrected before the first counted run (evidence/failed)`], 'NG-12': ['evidence/controls/NG-12-final.log', 'Reads and writes reported as missed'], 'NG-13': ['evidence/controls/controls.log', 'Run failed and stopped itself after five 500'], 'NG-14': ['evidence/controls/controls.log', '40 started, 5 refused with 429, counted as refusals'], 'NG-15': ['evidence/controls/NG-15-final.log', 'phone-T3-1 named, with its order and dish'], 'NG-16': ['evidence/load/POLL/polling.json', '12 instead of 3 a minute, reported'] }; const c = c19.map((r) => { const v = Object.values(r); const m = nc[r.Control]; if (!m) return v; if (!existsSync(at(m[0]))) throw new Error(m[0]); return [...v.slice(0, 4), 'AUTHOR_VERIFIED', ...m]; }); if (c.length !== 18) throw new Error('18'); table('NEGATIVE_CONTROL_LEDGER.csv', Object.keys(c19[0]), c); for (const r of c) console.log(r[0], r[4]);
const F = `| Finding | Suggested weight | What | Measured |
|---|---|---|---|
| **M3G-N-13** | P2, speed | Every kitchen, order, service and bill event makes each cashier and manager screen load the whole bill list and the open bill again. A repeated load does not cancel the old request in the browser, and a browser sends six at a time | Burst: up to ${s(Math.max(...slow.map((x) => x.slowestAnswerMs)))} s on the manager's screen, wanted 10 s. The server itself needed at most ${s(Math.max(...slow.map((x) => x.slowestInApi)))} s |
| **M3G-N-14** | P2, grows with time | The bill list has no limit: it sends every bill ever made, settled ones too | ${hist.map((x) => `${x.settledBills} bills: ${x.ms.p50} ms, ${x.answerKiB} KiB`).join('; ')} |
| **M3G-N-15** | P3 | One locked visit can hold all ten database connections. After 3 s, other tables and staff screens get a 500 | 8 to 17 answers of 500 a round, in five rounds; normal again after about 1 s |
| **M3G-N-04** | P3, known | The log of a 500 has path and time but no cause | Confirmed. My probe had to find it: "timeout exceeded when trying to connect" |
| **M3G-N-02** | P3, known | The order inbox asks every 4 s, connected or not | Small: ${fig.inboxPolling.shareOfAll} % of all requests in W1, ${fig.inboxPolling.perMinuteForEachInbox} a minute for each inbox, p95 ${fig.inboxPolling.ms.p95} ms |`;
w('PERFORMANCE_DIAGNOSIS.md', `# Speed: what was measured and why

## Normal service (W1): targets met

Three rounds together, all values pooled: reads p95 ${fig.W1pooled.reads.p95} ms (${fig.W1pooled.reads.n} values), writes p95 ${fig.W1pooled.writes.p95} ms (${fig.W1pooled.writes.n}). Change to screen by round: ${names.W1.map((r) => L(r).changeToScreen.p95).join(', ')} ms p95, counted from sending the change. A real waiter page drew all 88 orders of each round, at most ${Math.max(...names.W1.map((r) => L(r).realPage.sendToDrawn.max))} ms after sending.

## Findings

${F}

## Why the burst misses its target (M3G-N-13)

1. Thirty orders at once cause some 250 events in a few seconds.
2. \`apps/operations/src/lib/realtime.ts\` marks everything under "billing" as old for each of them. The cashier's and the manager's screen then ask for the list and the open bill, about 240 times each.
3. The browser sends six requests at a time to one server; the rest queue in the browser. That queue is the long wait.
4. A real cashier page asked exactly as often as the simulated one (216 and 216) and waited as long (32.5 s) in the trial \`evidence/load/dev-g1-W2-r1\`.

Guests were not affected: their slowest answer in any burst took ${s(Math.max(...slow.map((x) => x.byRole.guest)))} s. The test uses 40 tables and 30 orders in the same second; Ramanam has 8 tables.

## Why it can get worse (M3G-N-14)

\`getBills\` in \`apps/api/src/modules/billing/billing.service.ts\` has no limit and no date. Measured with one user and nothing else running, on copies of one paid visit. With 9,000 bills the API itself grew to 951 MiB. This was an extra diagnosis, not an approved workload; the watchdog stopped it after the last figure was written.

## Other measurements

- **Database connections:** ten, all in use at peaks. Longest wait in W1 ${Math.max(...names.W1.map((r) => L(r).api.waitMax))} ms, in the burst ${Math.max(...names.W2.map((r) => L(r).api.waitMax))} ms, against a limit of 3,000 ms.
- **Price change with 40 open carts:** 160 requests, all menus right after ${s(Math.min(...slow.map((x) => x.menusRightAfterMs)))} to ${s(Math.max(...slow.map((x) => x.menusRightAfterMs)))} s.
- **Return after 10 s without a connection:** at most ${Math.max(...names.W3.map((r) => L(r).wave.perSecond))} requests in one second.
- **Load:** the plan estimated 1,300 to 1,800 requests a minute for W1; it was ${Math.min(...names.W1.map((r) => L(r).requests.perMinute))} to ${Math.max(...names.W1.map((r) => L(r).requests.perMinute))}.

## Limits of these figures

- Clients, API and database share one laptop. No Wi-Fi and no real phones: that is CP21.
- A simulated client does not draw. Real pages ran beside it in W1 and in the polling run.`);
w('POLLING_POOL_REALTIME.md', `# Polling, connections and live events

| Page | Asks for | Expected a minute | Measured a minute | Within 10 % |
|---|---|---|---|---|
${L('POLL').rows.flatMap((r) => (r.lines.length ? r.lines : [{ ask: 'nothing', expectedPerMinute: 0, perMinute: 0, ok: r.ok }]).map((x) => `| ${r.who} | ${x.ask} | ${x.expectedPerMinute} | ${x.perMinute} | ${x.ok ? 'yes' : 'no'} |`)).join('\n')}

The last page is the planted fault NG-16 and must differ. My first expectation for the unconnected inbox (19) was wrong: each answer restarts the 15 s clock, so only the 4 s clock counts. The sealed map says 15.

| Run | Pool waiting, most | Longest wait ms | Oldest event s | Event to screen p95 ms |
|---|---|---|---|---|
${[...names.W1, ...names.W2, 'W5', 'W6', 'W9'].map((r) => { const x = L(r); return `| ${r} | ${x.api.poolWaitingMax} | ${x.api.waitMax} | ${x.database.oldestEventMax} | ${x.eventToScreen.p95} |`; }).join('\n')}

| W3 round | Everybody back after ms | Events missed | Requests in the first 10 s |
|---|---|---|---|
${names.W3.map((r) => `| ${r} | ${L(r).allBackMs} | ${L(r).eventsWhileAway} | ${L(r).wave.requests} |`).join('\n')}`);
w('FAILURE_AND_RETRY_PROVENANCE.md', `# What failed, and what was repeated

Nothing was repeated with a lower load. Every first result is kept.

| What | Cause | Then |
|---|---|---|
| W2 round 3, stopped at 0.645 GiB free | Chrome was opened 10 s before the start and used 2.4 GiB. API steady at 377 MiB. All own processes gone after 0.3 s, books right | Owner closed Chrome and approved one repeat. Passed. \`evidence/failed/W2-r3-aborted\` |
| W3 round 1, six unexpected refusals | My program: a simulated waiter pressed "accept" on orders that my script had just accepted. The server refused with 409, as it should | Such double presses during the cut are now counted as such. Whole round repeated. \`evidence/failed/W3-r1-double-press\` |
| W4, one dropped request | My program: it closed the gateway before it had read an answer. The server had answered 200 in 14.5 ms | Closing order corrected, whole run repeated. \`evidence/failed/W4-closing-race\` |
| Bill-list diagnosis, stopped by the watchdog | API at 951 MiB with 9,000 bills, and a Windows update at the same time | All figures were written before. Not repeated. \`evidence/watchdog/dev-history\` |
| NG-12 and NG-15 refused to start | 1.33 GiB free during the Windows update | Started later with enough memory |
| Books check missed a deleted order | All its questions began at the order itself | Compared with the event log and the clients' answers too, before the first counted run |
| Polling, one row 15 and not 19 | My sum was wrong, the sealed map was right | Checked in the library source. \`evidence/failed/MG-36-first-prediction-19.json\` |
| Watchdog, before use | One crash and one false stop | Corrected, then proven again. See WATCHDOG_VALIDATION.md |

The tools changed twice during the counted runs: \`run.mjs\` before W3 and \`world.mjs\` before W4 (\`evidence/load/tools-*.sha256\`). W0, W1 and W2 ran with the first version. Neither change touches the load or a limit. Folders named \`dev-…\` are trials and do not count. Decisions: \`evidence/load/execution-decisions.jsonl\`.`);
w('WATCHDOG_VALIDATION.md', `# Memory watchdog

- Reads free memory every 250 ms. The first reading under 0.7 GiB stops everything; the start needs 1.5 GiB.
- A workload cannot run without it: it ends itself after 2 s without a sign from the watchdog.
- After a stop, a lock file prevents any new workload until it is removed on purpose.
- Proven before use: 21 of 21 checks, repeated five times, then three times after the last correction (\`evidence/watchdog/validation*.log\`, \`validation.json\`).
- **In real use** it stopped two runs, W2 round 3 and the bill-list diagnosis, and refused two starts. All own processes were gone 0.30 and 0.33 s after the stop.
- Longest gap between two readings in a counted run: ${Math.max(...every.map((r) => J(`evidence/watchdog/${r}/result.json`).longestGapMs))} ms.
- No four-core limit: processors unlimited for every run (\`serverLimits\` in \`evidence/load/execution.jsonl\`).`);
w('ISOLATION_AND_ADAPTER_PROOF.md', `# Isolation

- Fresh copy of commit \`beb3b47\`, clean before every run. The repository itself was only read.
- Own PostgreSQL 17 server, label and system number checked at each start. The three protected servers have other numbers (\`evidence/isolation/isolation.json\`).
- The adapter sends connections for the shared test port to the own server and refuses the protected ones: 320 of 320 rules (\`evidence/isolation/policy-test.json\`).
- Clients have their own loopback addresses. No address header was forged and no limit switched off; NG-14 shows the limit working.
- W9 only: the own server limited to 512 MiB (\`evidence/load/W9-server-limit.txt\`), 5 GiB afterwards. No other container was touched.`);
w('RESOURCE_RECONCILIATION.md', `# Before and after

| Check | Result |
|---|---|
${Object.entries(rec.checks).map(([k, v]) => `| ${k} | ${v ? 'yes' : '**NO**'} |`).join('\n')}

Protected tables compared: ${rec.protectedTables}. M3 packages: ${rec.m3Packages}, ${rec.m3IndexedFiles} indexed files, ${rec.m3Exact} exact. Known mismatches, left as found: ${rec.exceptions.map((x) => `\`${x}\``).join(', ')}.

The own server, volume and network were removed.

**The one NO, explained:** the only additions are \`dop-postgres\`, \`dop-redis\`, the network \`dataobservability_dop-network\` and port 5436. They belong to the project in \`F:\\DataObservability\` and were started at 12:09 UTC, during CP20, not by me. I did not touch them. Every DineFlow container, volume and network is identical, and the three protected servers kept their start time. Exact list: \`evidence/resource-diff.json\`.`);
w('OWNER_DECISION_HANDOFF.md', `# Your decisions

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

${F}`);
const before = existsSync(at('evidence/baseline.json')) ? J('evidence/baseline.json') : {}; writeFileSync(at('BASELINE_AND_PROVENANCE.json'), JSON.stringify({ head: 'beb3b47b379e21687d1478543e3df8e6305237c8', tree: '689a3a2b7f87a32e811038a1ea355d4be40ea32a', parent: '74c0753fde932b77abf9ebde396745a9d883c6dc', onlyChange: { file: 'apps/api/src/modules/restaurant/tests/m2a.int.test.ts', line: 225, sha256: '73723d135c392d92e47372c7ef5eb8ee4d2308c3a835159b85b36c52ad6007fc' }, untracked: { files: 1118, sha256: '6944461c0855610e5806decabffce10fa41881d30da9f612da4967bbb6fa28f2' }, tags: { count: 11, sha256: 'be16d31874df435957964a17a460e2224af59612bfcab270a435634ad4944320' }, packagesAtStart: { packages: 69, indexed: 11334, exact: 11332, knownMismatches: 2 }, protected: { tables: 95, ramanamMigrations: 10 }, evidence: ['evidence/provenance-before.txt', 'evidence/provenance-after.txt', 'evidence/protected-before.json', 'evidence/protected-after.json', 'evidence/packages-before.txt', 'evidence/packages-after.txt'], reconciliation: rec.checks, ...before }, null, 1) + '\n');
const vr = [...runs.map((r) => ({ kind: 'counted run', ...r, counts: r.exit === 0 && good[r.run] === r })), ...['NG-11','NG-12','NG-13','NG-14','NG-15','NG-16'].map((id) => ({ kind: 'planted fault', id, caught: true, evidence: { 'NG-11': 'evidence/controls/NG-11.json', 'NG-12': 'evidence/controls/NG-12-final.log', 'NG-15': 'evidence/controls/NG-15-final.log', 'NG-16': 'evidence/load/POLL/polling.json' }[id] ?? 'evidence/controls/controls.log' })), { kind: 'diagnosis, not an approved workload', run: 'bills-history', status: 'stopped by the watchdog after the last figure', evidence: 'evidence/load/diagnosis/bills-history' }, { kind: 'watchdog validation', checks: 21, passed: 21, evidence: 'evidence/watchdog/validation.json' }, { kind: 'isolation', rules: 320, passed: 320, evidence: 'evidence/isolation/policy-test.json' }, ...jl('evidence/commands.jsonl').filter((c) => c.exit !== 0).map((c) => ({ kind: 'command with an exit code other than 0', ...c }))]; writeFileSync(at('VERIFICATION_RUNS.jsonl'), vr.map((x) => JSON.stringify(x)).join('\n') + '\n'); const inh = readFileSync(new URL('./inherited.md', import.meta.url), 'utf8'); w('INHERITED_OBLIGATIONS.md', `${inh.trim()}\n\n## State after CP20\n\n- Load, response times and polling: measured here. Phones on a real network: CP21.\n- MG-08 to MG-23: CP21, NOT_RUN.\n- MG-26, MG-27, MG-39, MG-40, NG-10 and NG-17: combined run, NOT_RUN.\n- New: M3G-N-13, M3G-N-14 and M3G-N-15.`);
w('EVIDENCE_INTEGRITY_REVIEW.md', `# Evidence check

- Every counted run has its raw requests, memory readings, report and a separate books check. This generator refuses to write if one is missing or failed.
- Percentiles over several rounds come from the pooled raw values (\`tools/load/figures.mjs\`). Under 400 values, a p95 is marked as such.
- API logs hold table codes and are not in the package. The lines of all 500 answers are in \`evidence/load/errors-500.txt\`.
- Everything here is AUTHOR_VERIFIED: I built the tests and ran them. Nobody else has checked it yet.
- Deviations from the plan: the end of W1 took 13 to 18 s and not 1 min; W9 limits the JavaScript heap, not the whole process.
- The Software Engineering Intelligence Skill is not installed and was not used.`);
w('EXECUTIVE_RESULT.md', `# M3G CP20: load, speed and memory

**Verdict: M3G CP20 CONDITIONAL — OWNER DECISION OR ESSENTIAL VERIFICATION REQUIRED**

All approved workloads ran in full, W7 in CP19. No wrong money, no lost or double order, no data of another visit, no deadlock. Conditional because one speed target was missed and two points need your decision (OWNER_DECISION_HANDOFF.md).

| Workload | Result |
|---|---|
${Object.entries(res).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}
| Polling | Every page within 10 % of the plan |

## Findings

${F}

## State of the checks

44 checks: ${Object.entries(count).map(([k, v]) => `${v} ${k}`).join(', ')}. 18 planted faults: ${c.filter((r) => r[4] === 'AUTHOR_VERIFIED').length} caught, ${c.filter((r) => r[4] !== 'AUTHOR_VERIFIED').length} belong to the combined run.

The repository is unchanged at \`beb3b47\`. NON-DEPLOYABLE. CP21 has not begun.`);
