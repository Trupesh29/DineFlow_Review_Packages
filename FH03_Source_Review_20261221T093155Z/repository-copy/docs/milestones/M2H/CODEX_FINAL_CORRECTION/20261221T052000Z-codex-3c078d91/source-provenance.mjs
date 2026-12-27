import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const base = 'b557f417e8d34db0f647b8cfeef67c7614dbb4d7';
const head = git('rev-parse', 'HEAD');
const tracked = git('diff', '--name-only', 'HEAD').split(/\r?\n/).filter(Boolean);
const added = [
  'scripts/verification/m2h/coverage-integrity.test.mjs',
  'scripts/verification/m2g/proxy-diagnostics.mjs',
  'scripts/verification/m2g/proxy-diagnostics.test.mjs',
];
const files = [...new Set([...tracked, ...added])].sort();
const hashes = Object.fromEntries(files.map((rel) => [rel,
  createHash('sha256').update(readFileSync(path.join(root, rel))).digest('hex')]));
const result = {
  capturedAt: new Date().toISOString(),
  branch: git('branch', '--show-current'),
  reviewedCandidate: base,
  baselineHead: head,
  candidateAncestor: git('merge-base', base, head) === base,
  correctedCommit: null,
  trackedChangedPaths: tracked,
  addedUntrackedSourcePaths: added,
  hashes,
};
writeFileSync(path.join(dir, 'source-provenance.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ head, candidateAncestor: result.candidateAncestor, tracked: tracked.length, added: added.length }));
