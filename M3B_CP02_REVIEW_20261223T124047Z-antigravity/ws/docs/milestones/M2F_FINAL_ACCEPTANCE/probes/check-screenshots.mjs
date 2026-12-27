import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../..');
const report=readFileSync(path.join(root,'docs/milestones/M2F_CORRECTION/REGRESSION_RESULTS.md'),'utf8');
const entries=[...report.matchAll(/- `([^\`]+\.png)`: `([A-F0-9]{64})`/g)];
if (entries.length!==7) throw new Error('Expected seven published PNG checksums');
const hash=(file) => createHash('sha256').update(readFileSync(file)).digest('hex').toUpperCase();
const results=entries.map(([,name,expected]) => {
  const correction=hash(path.join(root,'docs/milestones/M2F_CORRECTION/screenshots',name));
  const original=hash(path.join(root,'docs/evidence/verification-runs/M2F_RAMANAM/20261216T075555Z-d70a3405/screenshots',name));
  return {name,expected,correction,original,match:expected===correction && expected===original};
});
writeFileSync(path.join(root,'docs/milestones/M2F_FINAL_ACCEPTANCE/evidence/original-png-checksums.json'),JSON.stringify(results,null,2)+'\n');
if (results.some((r) => !r.match)) process.exitCode=1;
console.log(results.map((r) => r.name+': '+r.match).join('\n'));
