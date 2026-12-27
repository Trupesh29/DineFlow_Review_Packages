import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(ownDir, '../../../../');
const registry = JSON.parse(readFileSync(path.join(root, 'docs/milestones/M2H/requirements-registry.json'), 'utf8'));
const runId = '20261221T042529Z-8e58b14d';
const manifest = JSON.parse(readFileSync(path.join(root, 'docs/evidence/verification-runs/M2', runId, 'manifest.json'), 'utf8'));
const stageMap = new Map(manifest.stages.map(stage => [stage.id, stage]));
const rows = registry.requirements.map(req => {
  const boundStages = req.stageBindings.map(id => {
    const st = stageMap.get(id);
    return { id, status: st?.status ?? 'NOT_RUN', runId: st?.childRunId ?? null,
      log: st?.logRel ? `docs/evidence/verification-runs/M2/${runId}/${st.logRel}` : null };
  });
  let disposition;
  let freshness;
  let limitation = null;
  if (req.id === 'G05-REQ-11') { disposition = 'DEFERRED_APPROVED'; freshness = 'not applicable'; }
  else if (req.id === 'M2-UX-02') { disposition = 'MANUAL_PENDING'; freshness = 'not run'; }
  else if (req.id === 'M2-UX-01') {
    disposition = 'PARTIAL'; freshness = 'fresh';
    limitation = '24 role/viewport checks passed, but a separate isolated T1 Kitchen GET returned a browser-visible HTTP 504. The 390px last guest category requires explicit strip scrolling for full visibility.';
  } else if (req.id === 'M2-VER-01') {
    disposition = 'PARTIAL'; freshness = 'fresh';
    limitation = 'Negative controls and final resource reconciliation passed, while the complete committed pnpm verify:m2 command exited 1 at isolated T1. Its machine coverage matrix omits that mandatory stage from all 52 requirement bindings.';
  } else if (req.id === 'M2-CFG-01') {
    disposition = 'VERIFIED_MIXED'; freshness = 'fresh integration/seed/master plus historical owner browser';
    limitation = 'Owner configuration browser test was accepted earlier; current fresh M2A integration and Ramanam master cover the unchanged data/config source.';
  } else if (req.id === 'M1-INF-01') {
    disposition = 'VERIFIED_MIXED'; freshness = 'fresh M1 plus validated reused populated upgrade';
    limitation = 'M2F populated-upgrade manifest was independently matched byte-for-byte to its committed M2G evidence snapshot with zero relevant source diff.';
  } else {
    disposition = boundStages.every(st => st.status === 'PASS') ? 'VERIFIED_FRESH' : 'PARTIAL';
    freshness = 'fresh bound checks';
    if (disposition === 'PARTIAL') limitation = 'One or more bound checks did not pass.';
  }
  return {
    id: req.id, title: req.title, domain: req.domain, mandatory: req.mandatory, risk: req.risk,
    origin: req.origin, acceptanceConditions: req.acceptanceConditions,
    implementationPaths: req.implementationPaths, exactTestIds: req.exactTestIds,
    boundStages, disposition, freshness, limitation,
  };
});
const summary = rows.reduce((out, row) => (out[row.disposition] = (out[row.disposition] ?? 0) + 1, out), {});
const result = { checkedAt: new Date().toISOString(), sourceCandidate: 'b557f417e8d34db0f647b8cfeef67c7614dbb4d7',
  testedHead: manifest.provenance.headSha, runId, parentStatus: manifest.status,
  machineClaim: JSON.parse(readFileSync(path.join(root, 'docs/evidence/verification-runs/M2', runId, 'coverage-matrix.json'), 'utf8')).summary,
  independentSummary: summary, rows,
  note: 'Per-requirement statuses describe scoped evidence. The full acceptance remains conditional because isolated T1 failed and T2-T8 were not executed. Fresh stage bindings alone do not make a full command PASS.' };
writeFileSync(path.join(ownDir, 'requirements-independent.json'), JSON.stringify(result, null, 2) + '\n');

const lines = [
  '# M2H independent requirement coverage', '',
  `Candidate \`b557f41\`; tested docs-only HEAD \`${manifest.provenance.headSha}\`. Parent run \`${runId}\` exited 1 and status is **${manifest.status}**.`, '',
  `Registry: ${rows.length} requirements, ${rows.filter(x => x.mandatory).length} mandatory. Independent scoped dispositions: ${Object.entries(summary).map(([k,v]) => `${k} ${v}`).join('; ')}.`, '',
  'The committed machine matrix says 50 `VERIFIED_FRESH` even though isolated T1 failed. No requirement binds `m2g_isolated_scenarios`; therefore its 50-row summary is a stage-binding result, not a complete acceptance verdict. The parent manifest correctly says FAIL. This report narrows `M2-UX-01` and `M2-VER-01` to PARTIAL.', '',
  'For each row, origin, acceptance condition, implementation paths, exact test IDs, run IDs, and full stage references are preserved in `requirements-independent.json`. Stage abbreviations below: `M1` complete M1, `ALT` reverse integration, `MASTER` concurrent master, `RESP` responsive, `NEG` negative controls, `RESOURCE` resource reconciliation.', '',
  '| ID | Domain | Risk | Disposition | Evidence mode and bound stages |',
  '|---|---|---|---|---|',
];
const alias = { m1_foundation_complete:'M1',altorder_integration:'ALT',m2g_concurrent_master:'MASTER',m2g_responsive_and_a11y:'RESP',m2_unit_and_negative_controls:'NEG',post_run_reconciliation:'RESOURCE' };
for (const row of rows) {
  const stages = row.boundStages.map(x => `${alias[x.id] ?? x.id}:${x.status}`).join(', ') || '—';
  lines.push(`| ${row.id} | ${row.domain} | ${row.risk} | ${row.disposition} | ${row.freshness}; ${stages} |`);
}
lines.push('', '## Scope limits', '',
  '- Isolated T1 completed its business/financial assertions but failed the mandatory zero-5xx check. Isolated T2–T8 did not execute in this command. No row-level PASS overrides that acceptance failure.',
  '- `M2-CFG-01` includes an earlier accepted Owner browser test; `M1-INF-01` includes a validated reused populated upgrade. Both are marked mixed instead of fresh-only.',
  '- `G05-REQ-11` remains the approved M4 deferral. `M2-UX-02` remains the physical-phone/LAN rehearsal before presentation. Neither is claimed complete.',
  '- The requirement matrix is evidence traceability, not proof that every possible state or accessibility criterion was exhaustively tested.', '');
writeFileSync(path.join(ownDir, 'REQUIREMENTS_COVERAGE.md'), lines.join('\n'));
console.log(JSON.stringify({ total: rows.length, mandatory: rows.filter(x => x.mandatory).length, summary }));
