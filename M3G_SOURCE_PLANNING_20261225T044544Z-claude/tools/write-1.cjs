const f = require('fs'); const P = process.argv[2]; const REPO = 'F:/DineFlow/';
const w = (n, t) => f.writeFileSync(`${P}/${n}`, t.trim() + '\n');
const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
const csv = (n, head, rows) => { for (const r of rows) if (r.length !== head.length) throw new Error(`${n}: ${r[0]} has ${r.length} of ${head.length}`); w(n, [head, ...rows].map((r) => r.map(q).join(',')).join('\n')); return rows.length; };
const reg = JSON.parse(f.readFileSync('F:/DineFlow-Review-Packages/M3A_20261223T093930Z-claude/REQUIREMENTS_REGISTRY.json', 'utf8'));
const rows = reg.requirements.filter((r) => r.milestone === 'M3G'); const tests = reg.tests.filter((t) => t.milestone === 'M3G'); const T = (id) => reg.tests.find((t) => t.id === id);
if (rows.length !== 3) throw new Error('rows');

// ---------- source citations, checked against the frozen files ----------
const CITE = [
  ['apps/api/src/database/prisma.service.ts', 15, 'connectionTimeoutMillis: 3000', 'Database pool: no maximum given, so the driver default of 10 connections; 3 s wait'],
  ['apps/api/src/database/prisma.service.ts', 20, 'maxWait: 10_000', 'Transaction limits: 10 s to start, 15 s to finish'],
  ['apps/api/src/realtime/realtime.gateway.ts', 57, 'this.pollTimer = setInterval', 'Event sender wakes every 250 ms'],
  ['apps/api/src/modules/outbox/outbox.dispatcher.ts', 74, 'limit = 20', 'At most 20 events a pass, one after another'],
  ['apps/api/src/modules/sessions/sessions.service.ts', 89, 'LoginRateLimiter(40, 60_000)', 'Guest requests per address and minute: 40, fixed in the code'],
  ['apps/api/src/modules/sessions/sessions.service.ts', 91, 'GUEST_CLAIMS_PER_MINUTE_PER_IP', 'Start Ordering per address and minute: 40, configurable'],
  ['apps/api/src/modules/sessions/sessions.service.ts', 672, 'getPublicMenu', 'Whole menu is read from the database on every request'],
  ['apps/api/src/common/filters/http-exception.filter.ts', 6, 'catch(exception', 'Unexpected errors become 500 and their cause is not logged'],
  ['apps/api/src/modules/orders/orders.controller.ts', 86, 'initial/reconcile', 'D-C02 route'],
  ['apps/api/src/modules/orders/orders.service.ts', 415, 'reconcileInitialGuestOrder', 'D-C02 service'],
  ['apps/api/src/modules/sessions/sessions.service.ts', 44, 'BOOTSTRAP_TTL_MS = 30 * 60', 'A guest bootstrap lives 30 minutes'],
  ['apps/api/src/modules/orders/orders.service.ts', 698, 'hashRequest({ orderId, ...input })', 'C06-F-03: the two fields are part of the repeat check'],
  ['packages/contracts/src/orders/index.ts', 92, 'verifyGuestCredentialId', 'C06-F-03 field 1'],
  ['packages/contracts/src/orders/index.ts', 93, 'correlationRef', 'C06-F-03 field 2'],
  ['apps/guest/src/features/guest-access/pages/GuestTablePage.tsx', 124, '20_000', 'Waiting phone asks every 20 s'],
  ['apps/guest/src/features/guest-access/pages/GuestTablePage.tsx', 196, '60_000', 'Menu every 60 s without a live connection'],
  ['apps/guest/src/features/cart/orderSubmission.ts', 173, 'reconcileInitialGuestOrder', 'Only caller of the D-C02 route'],
  ['apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.tsx', 50, 'setInterval', 'Order inbox asks every 4 s, connected or not'],
  ['apps/operations/src/features/waiter-pos/WaiterPosPanel.tsx', 35, '15_000', 'POS floor every 15 s when not connected'],
  ['scripts/verification/verify-m1.mjs', 194, 'docker compose up -d --wait', 'M1 stage 1 touches the shared containers'],
  ['scripts/verification/m2g/api-runtime.mjs', 68, "'archive'", 'M2G builds the API from the commit, not from the files on disk'],
  ['scripts/verification/m2h/resource-audit.mjs', 114, 'mismatches.push', 'A missing history file fails the M2 gate at the end'],
  ['scripts/verification/m2g/verify-m2g-env.mjs', 376, '${httpPort}:80', 'M2G test site is opened on every network address'],
  ['tests/e2e/m2g/scenarios/scenarios.ts', 400, 'closeWhileOpenReq', 'The T3 request that failed once'],
];
for (const [file, line, text] of CITE) { const l = f.readFileSync(REPO + file, 'utf8').split(/\r?\n/)[line - 1] ?? ''; if (!l.includes(text)) throw new Error(`cite ${file}:${line} | ${l}`); }
if (/socket\.io/.test(f.readFileSync(REPO + 'infrastructure/verification/nginx-https.conf.template', 'utf8'))) throw new Error('https template');

w('BASELINE_AND_PROVENANCE.md', `
# Baseline

| Item | Expected | Found |
|---|---|---|
| Branch | \`Trupesh2\` | same |
| Commit | \`74c0753fde932b77abf9ebde396745a9d883c6dc\` | same |
| Tree | \`640f303e96b405a7923216708b76072801eac591\` | same |
| Only parent | \`29a261535d981439c787ab9e976a36fe10792052\` | same |
| Files in the commit | 28 changed, 15 added | same |
| Changed or staged files | 0 | 0 |
| Untracked paths | 1,118, \`6944461c…\` | same |
| Tags | 11, \`be16d318…\` | same |
| Free disk C / D / F | 8 / 5 / 10 GiB needed | 49 / 57 / 45 GiB |

Tag hash: object, type, tab and ref name of every tag, without the last line end. No Git lock file was present.

## Docker: NOT_RUN

Docker Desktop was not running. I did not start it, because that would start the protected containers. So containers, volumes, networks, databases, migrations and sequences are **NOT_RUN**. The last known state is in the M3F freeze: 3 running and 3 stopped containers, 19 volumes, 6 networks, 95 tables, 10 migrations, no order sequence. A read-only fingerprint must be the first step of CP19.

## Skill

The Software Engineering Intelligence Skill is not installed. Engineering Protocol v1.0 was applied directly. I found no separate protocol file in the evidence folder; I used the rules EP01 to EP15 as your order lists them.`);

w('EVIDENCE_INTEGRITY_REVIEW.md', `
# Evidence integrity

Every indexed file of every earlier M3 package was hashed again, before and after writing.

| | Expected | Found |
|---|---|---|
| Packages | 60 | 60 |
| Entries | 9,925 | 9,925 |
| Exact | 9,923 | 9,923 |
| Known differences | 2 | 2 |
| Missing, duplicate, outside the folder | 0 | 0 |

**The two known files** were checked in memory only. Without the four added spaces, both have their indexed hash:

1. \`M3C_FINAL_FREEZE_20261224T112136Z-antigravity/RESOURCE_RECONCILIATION.md\`, 9 lines
2. \`M3D_COMBINED_INDEPENDENT_20261224T144924Z-antigravity/EXECUTIVE_RESULT.md\`, 29 lines

The three M3F packages named in your order have the index hashes and counts you gave.

**Not verified, and not claimed:** \`R04_HANDOFF_ENV_20261223T065624Z-claude\` (7 of 22 changed living files), and the other index formats of \`R04_DIAGNOSIS_20261222T141310Z-codex\` and \`PUB_R04_PRIVATE_PUSH_20261223T090030Z\`. They were read as background only.

Lists: \`evidence/packages.json\`, \`evidence/packages-after.json\`.`);

// ---------- requirements ----------
const cov = { 'M3-REG-01': ['CP19 and final', 'Verification only', 'MG-01 to MG-03, MG-07, MG-24 to MG-27'], 'M3-REG-03': ['CP19', 'Verification only', 'MG-04 to MG-06'], 'M3-MAN-01': ['CP21', 'Owner and phones', 'MG-08 to MG-23'] };
const R = rows.map((r) => ['REGISTERED', r.id, r.priority, r.title, r.sourceStatus, r.gap, r.proposedTestIds.join(' '), r.expectedOutcomes.join(' | '), ...cov[r.id], 'M3A REQUIREMENTS_REGISTRY.json']);
for (const t of tests.filter((t) => t.kind !== 'physical')) R.push(['REGISTERED TEST', t.id, '', t.title, t.status, '', t.id, t.expected, t.id === 'M3-T12' ? 'final' : 'CP19', 'Verification only', { 'M3-G-REG-01': 'MG-01', 'M3-G-REG-02': 'MG-02', 'M3-G-REG-04': 'MG-04', 'M3-T12': 'MG-07' }[t.id], t.id === 'M3-T12' ? 'Registry test of M3G; named by no M3G row, but by the gate schedule in M3A_VERIFICATION_PLAN.md' : 'M3A registry']);
R.push(['REGISTERED TEST', 'M3-G-REG-03', '', T('M3-G-REG-03').title, 'Label M3D; bound to the M3G row M3-REG-01', '', 'M3-G-REG-03', T('M3-G-REG-03').expected, 'CP19', 'Verification only', 'MG-03', 'M3A registry']);
const add = (kind, id, pr, title, state, gap, where, how, checks, src) => R.push([kind, id, pr, title, state, gap, '', '', where, how, checks, src]);
add('GATE SCHEDULE', 'All widths', '', 'Guest 320, 390, 768; waiter and POS 390 to 1440 plus 320; other roles as in M2', 'Partly covered', 'Four newer screens have no width check', 'final', 'External browser check', 'MG-26', 'M3A_VERIFICATION_PLAN.md, gate schedule');
add('INHERITED', 'RAM-UPG-F01', '', 'Same thing as M3-REG-03', 'Alias', 'Not counted twice', 'CP19', '', 'MG-04 to MG-06', 'D17_CLOSURE_RECORD.md');
add('INHERITED', 'Load, memory, response time, polling', 'none', 'No M3G row exists. Targets N01 to N03 are in TRD.md as proposals; the original plan has them in M7 (test E20)', 'No accepted pass limit', 'You must set the limits', 'CP20', 'Measurement', 'MG-28 to MG-38', 'M3D to M3F freeze records; TRD.md:80-82');
add('INHERITED', 'D-C02', 'none', 'Can the check of an old first order be retired?', 'Decision', 'Decision only', 'CP21', 'Decide; change later', 'MG-39', 'G06_DIRECT_CLAIM.md, rule 13');
add('INHERITED', 'C06-F-03', 'P4', 'Two ignored fields in the accept request', 'Decision', 'Decision only', 'CP21', 'Decide; change later', 'MG-40', 'M3C freeze');
add('INHERITED', 'IND-01', 'info', 'A test once timed out with 0.96 GiB of free memory', 'Kept for M3G', '', 'CP20', 'Measurement', 'MG-37', 'M3C freeze');
add('INHERITED', 'M2-UX-02', '', 'Phone rehearsal before the presentation', 'Partly satisfied in R04, before Start Ordering existed', 'Not reusable: the way in has changed', 'CP21', 'Covered by M3-MAN-01', 'MG-08 to MG-23', 'R04_PHYSICAL_VERIFICATION.md');
add('ACCEPTED P4', 'M3F-N-06, M3F-N-07, C08-F-01, C09-F-01, C07-F-03, C06-F-04, C06-F-05', 'P4', 'Accepted earlier', 'Not reopened', '', '', 'None', '', 'Freeze records');
const nReq = csv('REQUIREMENTS_RECONCILIATION.csv', ['Kind', 'Id', 'Priority', 'Wording', 'Status now', 'Gap', 'Registry tests', 'Registry acceptance', 'Checkpoint', 'Work', 'Checks here', 'Source'], R);

// ---------- acceptance ledger ----------
const L = []; const a = (id, req, title, risk, oracle, who, ev) => L.push([id, req, title, risk, oracle, who, ev, 'NOT_RUN']);
a('MG-01', 'M3-REG-01 / M3-G-REG-01', 'M1 gate, unmodified', 'R1', 'Exit 0; stages 1, 2, 3, 4, 5 and 7 PASS in its manifest; cleanup ok', 'Author and independent', 'evidence/gates/m1');
a('MG-02', 'M3-REG-01 / M3-G-REG-02', 'M2 gate, profile full, unmodified', 'R1', 'Exit 0; all 12 stages PASS, none reused; acceptanceEligible true; ledger 301500/57000/244500/6113/6113/256726, nine receipts', 'Author and independent', 'evidence/gates/m2');
a('MG-03', 'M3-REG-01 / M3-G-REG-03', 'R04 suites, and every changed admission test compared with its replacement', 'R1', 'Suites pass; for each changed expectation since r04-verified an equal or stronger one is named; none is missing', 'Author and independent', 'evidence/r04-map.csv');
a('MG-04', 'M3-REG-03 / M3-G-REG-04', 'T3 at least 20 times under the load of the failed run', 'R2', '20 complete runs with error cause and arrival logs. A failure is explained, or reported open. No failure is reported as "not reproduced"', 'Author; independent repeats 5', 'evidence/t3');
a('MG-05', 'M3-REG-03', 'The error cause is really captured', 'R2', 'A planted reset is recorded with its code, socket and time', 'Author', 'evidence/t3/capture');
a('MG-06', 'M3-REG-03', 'The suspected mechanism, tested on its own', 'R2', 'T3 on the original gateway with its 5 s idle limit, 10 runs, idle time before the failing request recorded. A result either way is reported; the word "resolved" is not used', 'Author', 'evidence/t3/mechanism');
a('MG-07', 'M3-T12', 'Many tables at once', 'R1', 'Eight tables, two areas, four stations, six roles; ledger difference 0. Runs inside MG-02 as stage m2g_concurrent_master', 'Author and independent', 'evidence/gates/m2');
const phoneOwn = new Set(['M3-PH08', 'M3-PH14', 'M3-PH16']);
reg.tests.filter((t) => t.kind === 'physical').forEach((t, i) => a(`MG-${String(8 + i).padStart(2, '0')}`, `M3-MAN-01 / ${t.id}`, t.title, 'R1', t.expected, phoneOwn.has(t.id) ? 'Browser automation is enough (D-12); phone if practical' : 'Owner on a real phone; otherwise NOT_TESTED', 'evidence/phones'));
a('MG-24', 'M3-REG-01', 'M3 gate, unmodified', 'R1', 'Exit 0; every registered check passes. The number is read from the registry, not from this file', 'Author and independent', 'evidence/gates/m3');
a('MG-25', 'M3-REG-01', 'All 55 other M3 requirements bound to named checks of this run', 'R1', 'Every requirement has at least one passed check. The gate itself names 31 test ids of M3B only', 'Author; independent samples', 'evidence/requirement-map.json');
a('MG-26', 'Gate schedule', 'Widths', 'R3', 'No sideways scrolling and every main button reachable, on the M2G screens and on: sign-out, sold-out list, guest orders and guest bill', 'Author', 'evidence/widths');
a('MG-27', 'M3-REG-01', 'T1 to T8 with an independent SQL oracle', 'R1', 'Per scenario and in total EXACT; T6-B 337.5 becomes 338 per component; one paisa more in T5 gives DIFFERS', 'Author and independent', 'evidence/finance');
a('MG-28', 'Load, N02', 'W0 one user', 'R2', 'Reference values, no limit', 'Author', 'evidence/load/w0');
a('MG-29', 'Load, N01 to N03', 'W1 normal service with 100 clients, three runs', 'R1', 'Hard rules of WORKLOAD_AND_THRESHOLDS.csv; targets p95 under 500 ms and under 2 s', 'Author; independent one run', 'evidence/load/w1');
a('MG-30', 'Load', 'W2 thirty orders at once, and a price change with 40 open carts', 'R1', 'Hard rules; every client has the right menu within 5 s', 'Author; independent one round', 'evidence/load/w2');
a('MG-31', 'Load, N05', 'W3 everybody loses the connection for 10 s and returns', 'R1', 'All screens equal the database within 10 s without a reload', 'Author; independent one round', 'evidence/load/w3');
a('MG-32', 'Load', 'W4 all tables pay, close and open again, with old phones watching', 'R1', 'No old data on any phone; one payment and one receipt each', 'Author', 'evidence/load/w4');
a('MG-33', 'Load', 'W5 twenty minutes without a break', 'R2', 'Memory, connections and waiting events return to their level', 'Author', 'evidence/load/w5');
a('MG-34', 'Load', 'W6 more clients in steps, until a limit', 'R2', 'Describes where it ends. No pass mark. Hard rules still hold', 'Author', 'evidence/load/w6');
a('MG-35', 'Load', 'W8 all database connections busy', 'R1', 'Known answers, nothing half written, normal again within 10 s', 'Author; independent', 'evidence/load/w8');
a('MG-36', 'Polling', 'Requests a minute, measured against POLLING_AND_RESOURCE_MAP.md', 'R2', 'Within 10 % of the formula for each row', 'Author', 'evidence/load/polling.json');
a('MG-37', 'IND-01', 'W9 with limited memory for the test programs', 'R2', 'Hard rules hold; slow answers are reported', 'Author', 'evidence/load/w9');
a('MG-38', 'Load', 'Books after every load run', 'R1', 'SQL: orders = accepted requests; one bill a visit; paid = payable; receipts = payments; no number twice', 'Author and independent', 'evidence/load/oracle');
a('MG-39', 'D-C02', 'Decision proof', 'R1', 'The nine cases of D_C02_RECONCILIATION_DECISION.md give the listed answers', 'Author; independent review', 'evidence/decisions');
a('MG-40', 'C06-F-03', 'Decision proof', 'R1', 'The six cases of C06_F_03_FIELDS_REVIEW.md give the listed answers', 'Author; independent review', 'evidence/decisions');
a('MG-41', 'Isolation', 'Every connection reaches the run\'s own servers', 'R1', 'Server identities differ; writing sessions to protected databases are refused; every row of the adapter table has a test', 'Author and independent', 'evidence/isolation');
a('MG-42', 'M3-G-RES-01', 'Protected things before and after', 'R1', 'No difference in 95 tables, files, refs, containers, volumes, networks and packages', 'Author and independent', 'evidence/reconciliation');
a('MG-43', 'M3-G-RES-02', 'No empty success', 'R1', 'Each report exists, belongs to this run, has more than zero checks, and no skipped one', 'Author and independent', 'evidence/reports');
a('MG-44', 'Cleanup', 'Only own things removed, and all of them', 'R1', 'Nothing with this run\'s label is left; a failed removal ends with an error', 'Author and independent', 'evidence/cleanup');
const nAcc = csv('ACCEPTANCE_LEDGER.csv', ['Check', 'Requirement', 'What', 'Risk', 'Passes when', 'Who', 'Evidence', 'Status'], L);

const N = []; const n = (id, chk, fault, expect) => N.push([id, chk, fault, expect, 'NOT_RUN']);
n('NG-01', 'MG-41', 'Adapter switched off for one connection to port 5435', 'The run stops before any test');
n('NG-02', 'MG-41', 'A writing session to dineflow_ramanam, dineflow_dev, dineflow_test and dineflow_m1a_spike', 'Refused four times, by name');
n('NG-03', 'MG-41', '"docker compose up", "docker rm" and "docker volume rm" for a protected name', 'Refused three times');
n('NG-04', 'MG-02', 'One of the 120 history files missing in the copy', 'M2 gate ends with an error');
n('NG-05', 'MG-02', 'A copy with an uncommitted change', 'Refused before the start: M2G would test the commit, not the change');
n('NG-06', 'MG-01, MG-02', 'A test container that cannot be removed', 'Exit not 0');
n('NG-07', 'MG-43', 'Empty report; report of another run; zero checks', 'Refused three times');
n('NG-08', 'MG-05', 'Gateway cuts one idle connection', 'The cause is in the log as ECONNRESET');
n('NG-09', 'MG-25', 'The checks of each requirement taken away in turn', '55 of 55 noticed');
n('NG-10', 'MG-27', 'One paisa more in T5', 'DIFFERS');
n('NG-11', 'MG-38', 'One order deleted, one payment doubled, in a copy of the finished database', 'Both reported');
n('NG-12', 'MG-29', 'API answers 600 ms later', 'p95 target reported as missed');
n('NG-13', 'MG-29', 'One of a hundred answers replaced by a 500', 'Run fails');
n('NG-14', 'MG-29', 'Refusals by the address limit', 'Counted as refusals, never as success');
n('NG-15', 'MG-31', 'One client does not read again after returning', 'Named as wrong');
n('NG-16', 'MG-36', 'A browser with the 20 s question changed to 5 s', 'Difference reported');
n('NG-17', 'MG-26', 'A 400-pixel wide box on a 320-pixel page', 'Reported');
n('NG-18', 'MG-44', 'A forgotten network with the run\'s label', 'Reported, exit not 0');
const nNeg = csv('NEGATIVE_CONTROL_PLAN.csv', ['Control', 'Check', 'Planted fault', 'Must happen', 'Status'], N);

w('SOURCE_AND_DEPENDENCY_MAP.md', `
# Source map

Every line below was compared with the frozen files by the tool that wrote this document.

| Place | Line | Meaning |
|---|---|---|
${CITE.map(([file, line, , note]) => `| \`${file}\` | ${line} | ${note} |`).join('\n')}

## What depends on what

| If this changed | These accepted things would need new proof |
|---|---|
| Database pool or transaction limits | Every order, payment and claim test (R1) |
| Event sender | M3C events, M3F menu events, M3F checkout races (R1) |
| Polling on phones | CP16 waiting phone, menu, turnover (R2) |
| Order inbox polling | Expiry of old pending orders: reading the list is what expires them (R1) |
| Accept request | CP04 release, CP06 refusals, repeat protection (R1) |
| Old first-order check | CP05 recovery, R04 lost answers (R1) |

**No product change is proposed.** So all of this stays as accepted, unless a measurement shows a defect and you approve a correction.

## Checked and fine

- 51 transactions: none uses a second database connection inside. So a full pool cannot lock itself.
- Hidden tabs do not poll.
- One live connection a page; no page opens two.
- The production proxy file \`infrastructure/nginx.conf\` has a route for live updates.
- The words old M1 and M2 browser files look for were compared with today's source. Nothing suspicious was found. This is a hint, not a test.`);
console.log(JSON.stringify({ rows: rows.length, tests: tests.length, nReq, nAcc, nNeg, cites: CITE.length }));
