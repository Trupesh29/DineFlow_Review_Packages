import { readFileSync, writeFileSync } from 'node:fs'; const at = (f) => new URL(`../${f}`, import.meta.url); const W = (f, t) => writeFileSync(at(f), t.trim() + '\n'); const r = JSON.parse(readFileSync(at('evidence/reconciliation.json'))), g = JSON.parse(readFileSync(at('evidence/gates/m3/result/gate.json'))); const runs = readFileSync(at('evidence/gates/runs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
W('EXECUTIVE_RESULT.md', `# M3G CP19 C02: gates on a scratch commit

**M3G CONDITIONAL — ESSENTIAL VERIFICATION REQUIRED — NON-DEPLOYABLE**

Commit \`6795f6fa6ed4837d9c455ed21f38303cc2e14b8a\`, only in the throw-away copy: frozen \`74c0753\` plus the one line proven in C01. The owner allowed this commit there. The repository does not contain it.

| Gate | Result |
|---|---|
| Whole M3 gate | **${g.totals.passed} of ${g.totals.checks}** |
| 55 frozen requirements bound to its checks | 55 of 55 |
| Reverse-order stage of the M2 gate, which failed before | **pass**, 9 files, 56 tests |
| **Whole M2 gate with M1 inside** | **NOT_RUN** |

**Why M2 was not started:** one step needs about 4 GiB of free memory. There were 2.7 to 2.9 GiB. Four starts in CP19, at up to 3.35 GiB, were stopped by the memory watch. A fifth would have ended the same way.

**What is known about M2:** every stage has passed alone, on \`74c0753\` or on this commit, except stage 2 of M1. That is not a full gate. M3-REG-01 stays open, CP19 has not passed, CP20 was not started.`);
W('INDEPENDENT_HANDOFF.md', `# To go on

1. About 4 GiB of free memory. 
2. In the copy, on this commit: \`node scripts/verification/verify-m2.mjs --profile full\` through \`tools/gate.sh\`, about 35 minutes.
3. If it passes, the change still needs a review and a real commit. The tree of the real commit must equal this one, or the gates run again. Tree here: see \`evidence/scratch-commit.patch\` and the line below.

If the comment beside the line is corrected too, the tree is another one.

Reviewer: \`evidence/scratch-commit.patch\` must show one changed line and nothing else.`);
W('RESOURCE_RECONCILIATION.md', `# Before and after\n\n| Check | Result |\n|---|---|\n${Object.entries(r.checks).map(([k, v]) => `| ${k} | ${v ? 'yes' : '**NO**'} |`).join('\n')}\n\nM3 packages: ${r.m3Packages}, ${r.m3IndexedFiles} entries, ${r.m3Exact} exact; the two others are the known ones. Earlier: CP19 72fa312a…, C01 05b4ccfe….\n\nOwn servers are removed. The copy stays in the temporary folder, nothing runs there.`);
W('VERIFICATION_RUNS.jsonl', runs.map((x) => JSON.stringify(x)).join('\n') + '\n' + JSON.stringify({ label: 'm2-full', status: 'NOT_RUN', reason: 'free memory 2.7 to 2.9 GiB, about 4 needed' }));
