import { readFileSync, writeFileSync } from 'node:fs'; const W = (f, t) => writeFileSync(new URL(`../${f}`, import.meta.url), t.trim() + '\n'); const r = JSON.parse(readFileSync(new URL('../evidence/reconciliation.json', import.meta.url)));
W('EXECUTIVE_RESULT.md', `# M3G CP19 C01: proof of the test correction for M3G-N-09

**The one-line change works. It exists only as a proposal: \`PROPOSED_CHANGE.patch\`.**

Tried in a throw-away copy of \`74c0753\`. No commit there or anywhere. The repository was not touched, and the copy is back in its original state.

\`apps/api/src/modules/restaurant/tests/m2a.int.test.ts\`, line 225: \`'T1'\` becomes \`'T8'\`. No expectation changes.

| Run | Before | With the change |
|---|---|---|
| m2b, then m2a | m2a fails | |
| Reverse order, the gate's own script, nine files | fails in m2a | **pass, 56 of 56** |
| Usual order, 27 files in one database | pass, 322 (CP19) | **pass, 322 of 322** |
| Control: an open visit on T8 instead | | m2a fails, as it must |
| Types, lint of the file | | clean |

**Not shown:** the full M1 and M2 gates. They refuse a copy with an uncommitted change, and one M1 step needs about 4 GiB of free memory. CP19 stays conditional.

**Correction to the CP19 package:** it names line 223. The right line is **225**.`);
W('INDEPENDENT_HANDOFF.md', `# For the independent reviewer

1. The patch changes one word in one test. Is any expectation weaker? Lines 236 to 238 are untouched.
2. **Two words around it are now misleading**, and I left them because only one line was approved: the comment in line 224 still says "The seeded T1 by name", and the variable is still called \`t1\`. A better comment: "The seeded T8 by name: no earlier file, in either order of the gate, leaves a visit there open."
3. Rule M3-QR-04 (no new code during a visit) stays tested by \`qr-management.int.test.ts\`, which passed in the usual order.
4. T8 is free in the two orders the gates use. In another order that is not guaranteed.

## After the review

1. The change is committed by whoever you authorise.
2. The full M2 gate, with M1 inside, runs on that commit with about 4 GiB of free memory.
3. The M3 gate runs again on it: its source hash covers the test files.
4. Only then can CP19 pass and CP20 start.

T3, T12, the requirement map and the isolation proof of CP19 do not depend on this file. Whether they may be reused on the new commit is for you and the owner to decide.`);
W('RESOURCE_RECONCILIATION.md', `# Before and after\n\n| Check | Result |\n|---|---|\n${Object.entries(r.checks).map(([k, v]) => `| ${k} | ${v ? 'yes' : '**NO**'} |`).join('\n')}\n\nM3 packages: ${r.m3Packages}, ${r.m3IndexedFiles} entries, ${r.m3Exact} exact; the two others are the known ones. Previous package: M3G_CP19_20261225T053936Z-claude, index 72fa312a6a361ba090e5b0c3026f3dc4b038a3678ef1796ac27b9df5b578ae49.`);
W('VERIFICATION_RUNS.jsonl', [['m2b then m2a, before the change', 1, 'evidence/runs/1-before-the-change.json', 'expected failure'], ['reverse order with the change', 0, 'evidence/runs/2-reverse-order.log', '9 files, 56 tests'], ['control: visit on T8', 1, 'evidence/runs/3-control-visit-on-T8.json', 'expected failure'], ['usual order with the change', 0, 'evidence/runs/4-usual-order.log', '27 files, 322 tests'], ['types', 0, 'evidence/runs/5-typecheck.log', 'clean'], ['lint of the file', 0, null, 'clean']].map(([name, exit, evidence, result]) => JSON.stringify({ base: '74c0753 plus PROPOSED_CHANGE.patch', name, exit, evidence, result })).join('\n'));
