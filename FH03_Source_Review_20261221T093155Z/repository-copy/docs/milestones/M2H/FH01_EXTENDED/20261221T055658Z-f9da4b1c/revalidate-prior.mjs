import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const current = JSON.parse(readFileSync(path.join(dir, 'source-provenance-current.json'), 'utf8'));
const indexes = [
  ['independent111', 'docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/EVIDENCE_INDEX.json'],
  ['priorCorrection84', 'docs/milestones/M2H/CODEX_FINAL_CORRECTION/20261221T052000Z-codex-3c078d91/EVIDENCE_INDEX.json'],
];
const result = { checkedAt: new Date().toISOString(), indexes: {} };
for (const [label, rel] of indexes) {
  const indexBytes = readFileSync(path.join(root, rel));
  const index = JSON.parse(indexBytes);
  const matching = [];
  const expectedCurrentSourceChange = [];
  const unexpected = [];
  for (const item of index.artifacts) {
    const full = path.resolve(root, item.path);
    if (!full.startsWith(`${root}${path.sep}`)) { unexpected.push({ path: item.path, reason: 'unsafe path' }); continue; }
    try {
      const bytes = readFileSync(full);
      const actualSha256 = sha(bytes);
      if (bytes.length === item.bytes && actualSha256 === item.sha256) matching.push(item.path);
      else if (current.hashes[item.path]) expectedCurrentSourceChange.push({ path: item.path,
        expectedSha256: item.sha256, actualSha256 });
      else unexpected.push({ path: item.path, reason: 'hash or size changed', actualSha256 });
    } catch (err) { unexpected.push({ path: item.path, reason: String(err?.message ?? err) }); }
  }
  result.indexes[label] = { indexPath: rel, indexSha256: sha(indexBytes), indexed: index.artifacts.length,
    matching: matching.length, expectedCurrentSourceChange, unexpected };
}
writeFileSync(path.join(dir, 'prior-index-revalidation.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
if (Object.values(result.indexes).some((item) => item.unexpected.length)) process.exitCode = 1;
