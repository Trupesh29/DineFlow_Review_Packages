import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../../..');
const index = JSON.parse(readFileSync(path.join(dir, 'EVIDENCE_INDEX.json'), 'utf8'));
if (index.count !== index.artifacts.length) throw new Error('Index count mismatch');
const paths = new Set();
for (const row of index.artifacts) {
  if (paths.has(row.path)) throw new Error(`Duplicate indexed path: ${row.path}`);
  paths.add(row.path);
  if (/^(?:\/|[a-z]:)|(?:^|\/)\.\.(?:\/|$)/i.test(row.path)) throw new Error(`Unsafe indexed path: ${row.path}`);
  const target = path.resolve(root, row.path);
  if (!target.startsWith(`${root}${path.sep}`)) throw new Error(`Escaped root: ${row.path}`);
  const bytes = readFileSync(target);
  if (bytes.length !== row.bytes || createHash('sha256').update(bytes).digest('hex') !== row.sha256) {
    throw new Error(`Indexed size/SHA mismatch: ${row.path}`);
  }
}
console.log(JSON.stringify({ verified: index.count, own: index.ownCount,
  child: index.childCount, verdict: index.verdict }));
