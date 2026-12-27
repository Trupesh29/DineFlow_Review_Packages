import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const added = [
  'scripts/verification/m2h/coverage-integrity.test.mjs',
  'scripts/verification/m2g/proxy-diagnostics.mjs',
  'scripts/verification/m2g/proxy-diagnostics.test.mjs',
  'scripts/verification/m2g/health-diagnostics.mjs',
  'apps/api/src/common/middleware/verification-lifecycle.ts',
  'tests/e2e/m2g/m2g-reliability-diagnostic.spec.ts',
];
const tracked = git('diff', '--name-only', 'HEAD').split(/\r?\n/).filter(Boolean);
const files = [...new Set([...tracked, ...added])].sort();
const hashes = Object.fromEntries(files.map((p) => [p, sha(readFileSync(path.join(root, p)))]));
const earlier = JSON.parse(readFileSync(path.join(root,
  'docs/milestones/M2H/CODEX_FINAL_CORRECTION/20261221T052000Z-codex-3c078d91/source-provenance.json'), 'utf8'));
const fh02 = [
  'docs/milestones/M2H/requirements-registry.json',
  'scripts/verification/m2h/requirements-registry.mjs',
  'scripts/verification/verify-m2.mjs',
  'scripts/verification/m2h/coverage-integrity.test.mjs',
];
const fH02Diff = fh02.filter((p) => hashes[p] !== earlier.hashes[p]);
const out = { capturedAt: new Date().toISOString(), branch: git('branch', '--show-current'),
  head: git('rev-parse', 'HEAD'), reviewedCandidate: earlier.reviewedCandidate,
  candidateAncestor: git('merge-base', earlier.reviewedCandidate, git('rev-parse', 'HEAD')) === earlier.reviewedCandidate,
  correctedCommit: null, trackedChangedPaths: tracked, addedUntrackedSourcePaths: added,
  fh02PreservedExactly: fH02Diff.length === 0, fh02HashDiff: fH02Diff, hashes };
writeFileSync(path.join(dir, 'source-provenance-current.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ head: out.head, tracked: tracked.length, added: added.length,
  fh02PreservedExactly: out.fh02PreservedExactly }));
if (!out.fh02PreservedExactly || !out.candidateAncestor) process.exitCode = 1;
