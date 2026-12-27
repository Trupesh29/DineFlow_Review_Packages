import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { csv } from './csv.mjs'; const R = 'F:/DineFlow-Review-Packages/'; const at = (f) => new URL(`../${f}`, import.meta.url); const W = (f, t) => writeFileSync(at(f), t.trim() + '\n'); const J = (f) => JSON.parse(readFileSync(at(f))); const r = J('evidence/reconciliation.json'); const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`; const C19 = 'M3G_CP19_20261225T053936Z-claude', C2 = 'M3G_CP19_C02_20261225T080731Z-claude'; const m2 = J('evidence/gates/m2-reports/M2/20261225T094226Z-c71f6f38/manifest.json');
const now = { 'MG-01': ['AUTHOR_VERIFIED', 'evidence/gates/m2-reports/M1/20261225T094233Z-b2a52c09/manifest.json', 'Inside the full M2 gate. Stage 2 with 4 of 12 cores (rule 12)'], 'MG-02': ['AUTHOR_VERIFIED', 'evidence/gates/m2-reports/M2/20261225T094226Z-c71f6f38/manifest.json', '12 of 12 stages fresh; 50 requirements fresh, 1 deferred to M4, 1 by hand (phone)'], 'MG-07': ['AUTHOR_VERIFIED', 'evidence/finance/t12-oracle.json', 'Now inside the full gate'], 'MG-24': ['AUTHOR_VERIFIED', `${C2}/evidence/gates/m3/result/gate.json`, '647 of 647 on the scratch commit'], 'MG-25': ['AUTHOR_VERIFIED', `${C2}/evidence/requirement-map.json`, '55 of 55 on the scratch commit'], 'MG-42': ['AUTHOR_VERIFIED', 'evidence/reconciliation.json', 'Again for this run'] };
const rows = csv(readFileSync(`${R}${C19}/ACCEPTANCE_LEDGER.csv`, 'utf8')); const c = {}; const cols = Object.keys(rows[0]); writeFileSync(at('ACCEPTANCE_LEDGER.csv'), [cols, ...rows.map((x) => { const n = now[x.Check]; if (n) { const f = n[1].startsWith('M3G_') ? R + n[1] : at(n[1]); if (!existsSync(f)) throw new Error(n[1]); [x.Status, x['Evidence found'], x.Note] = n; } else if (x.Status === 'AUTHOR_VERIFIED') x.Note = `Package ${C19}, commit 74c0753. ${x.Note}`; c[x.Status] = (c[x.Status] ?? 0) + 1; return cols.map((k) => x[k]); })].map((l) => l.map(q).join(',')).join('\n') + '\n'); console.log(JSON.stringify(c));
W('EXECUTIVE_RESULT.md', `# M3G CP19 C04: the full M2 gate passes

**All CP19 gates are AUTHOR_VERIFIED on the scratch commit. CP19 is complete only when the one-line test correction is reviewed and committed. NON-DEPLOYABLE.**

Commit \`6795f6fa6ed4837d9c455ed21f38303cc2e14b8a\`, tree \`689a3a2b7f87a32e811038a1ea355d4be40ea32a\`, only in the throw-away copy: frozen \`74c0753\` plus one changed line in one test.

| Stage of the full M2 gate | Result | Seconds |
|---|---|---|
${m2.stages.map((s) => `| ${s.id} | ${s.status} | ${Math.round((s.durationMs ?? 0) / 1000)} |`).join('\n')}

- Exit 0 after 28 minutes. Nothing reused. 0 blocking gaps. The gate itself calls the run acceptable.
- **M1 inside it:** stages 1, 2, 3, 4, 5 and 7 pass.
- Tests: 1,081 Vitest, 137 Node, 21 browser; 0 failed, 0 skipped, 0 flaky.
- **Money of T12,** worked out again: exact. Gross 301500, adjustments 57000, net 244500, CGST 6113, SGST 6113, payable and paid 256726, nine receipts, change 14750. One paisa is noticed.
- Isolation: 498 noted Docker requests, 0 refused.
- M3 gate on the same commit: 647 of 647 (\`${C2}\`).

## Two things to know

1. **Rule 12, approved by the owner:** the container of M1 stage 2 saw 4 of 12 cores. Used exactly once. Gate files, command, tests, expectations and time limits are unchanged. The same unit tests also ran with all cores in stage 3.
2. **Memory:** one look of 331 was under 0.7 GiB (0.17), at one moment only.

## The first start in this package failed

M1 stage 7 stopped because of a leftover lock file of Vite from my single run in the morning. After the restart of Windows its process number belonged to a system service. Four such files were checked and removed in the copy (\`evidence/stale-locks.json\`). The passing run is a complete new one.`);
W('INDEPENDENT_HANDOFF.md', `# Next steps

1. **Review** the change: \`M3G_CP19_C01_20261225T075341Z-claude/PROPOSED_CHANGE.patch\`.
2. **Commit** it, by whoever the owner authorises. If the commit has the tree \`689a3a2b7f87a32e811038a1ea355d4be40ea32a\`, exactly this code was tested. With the comment in line 224 corrected as well, the tree is another one; the owner then decides what runs again.
3. T3, isolation and the R04 map were made on \`74c0753\`. The product code of both commits is the same; only one test file differs.

Worth checking: rule 12 in \`tools/policy.cjs\`; the reports in \`evidence/gates/m2-reports\`; that no stage was reused.`);
W('RESOURCE_RECONCILIATION.md', `# Before and after\n\n| Check | Result |\n|---|---|\n${Object.entries(r.checks).map(([k, v]) => `| ${k} | ${v ? 'yes' : '**NO**'} |`).join('\n')}\n\nM3 packages: ${r.m3Packages}, ${r.m3IndexedFiles} entries, ${r.m3Exact} exact; the two others are the known ones.\n\n**Correction to C03:** its table says NO for "every earlier review package as before". That was a wrong list tool of mine, which skipped C02 in the second count. No earlier package had changed.`);
W('VERIFICATION_RUNS.jsonl', readFileSync(at('evidence/gates/runs.jsonl'), 'utf8'));
