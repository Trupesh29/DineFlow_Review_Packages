import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../evidence');
const before=JSON.parse(readFileSync(path.join(dir,'checkpoint-before-inventory.json'),'utf8'));
const after=JSON.parse(readFileSync(path.join(dir,'after-inventory.json'),'utf8'));
const result={protectedDifferences:[],databaseDifferences:[],containersBefore:before.containers.map((s)=>s.split('|')[0]).sort(),
  containersAfter:after.containers.map((s)=>s.split('|')[0]).sort(),notes:['Only fingerprinted tables can be compared. test_records was not fingerprinted before the M1A test.']};
for (const [container, state] of Object.entries(before.databases)) {
  const next=after.databases[container];
  if (!next || next.error) { result.protectedDifferences.push({container,error:next?.error ?? 'missing'}); continue; }
  const added=next.available.filter((n)=>!state.available.includes(n)), missing=state.available.filter((n)=>!next.available.includes(n));
  if (added.length || missing.length) result.databaseDifferences.push({container,added,missing});
  for (const [db, protectedState] of Object.entries(state.protected)) {
    const current=next.protected[db];
    if (protectedState.absent !== current?.absent) result.protectedDifferences.push({db,field:'presence'});
    for (const [table, hash] of Object.entries(protectedState.fingerprints ?? {}))
      if (hash!==current?.fingerprints?.[table]) result.protectedDifferences.push({db,table,before:hash,after:current?.fingerprints?.[table]});
  }
}
writeFileSync(path.join(dir,'inventory-comparison.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
