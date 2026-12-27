import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const root=process.cwd(); const d=fs.readFileSync('.verification-cache/m2h-fh01-evidence-path.txt','utf8').trim();
const prev=path.join(root,'docs/milestones/M2H/CODEX_FINAL_CORRECTION/20261221T052000Z-codex-3c078d91');
const own=JSON.parse(fs.readFileSync(path.join(d,'source-provenance.json')));
const old=JSON.parse(fs.readFileSync(path.join(prev,'source-provenance.json')));
const hashDiff=Object.keys(old.hashes).filter(p=>old.hashes[p]!==own.hashes[p]);
const indices=[['prior',path.join(root,'docs/milestones/M2H_INDEPENDENT_ACCEPTANCE/20261221T040802Z-codex-e8de1678/EVIDENCE_INDEX.json')],['correction',path.join(prev,'EVIDENCE_INDEX.json')]];
const output={sourceHashes:Object.keys(old.hashes).length,sourceHashDiff:hashDiff,indices:{}};
for(const [name,f] of indices){const idx=JSON.parse(fs.readFileSync(f));let bad=[];for(const a of idx.artifacts){const target=path.resolve(root,a.path);if(!target.startsWith(root+path.sep)){bad.push(a.path);continue;}try{const b=fs.readFileSync(target);if(b.length!==a.bytes||crypto.createHash('sha256').update(b).digest('hex')!==a.sha256)bad.push(a.path)}catch{bad.push(a.path)}}output.indices[name]={count:idx.artifacts.length,bad}}
fs.writeFileSync(path.join(d,'preflight-evidence-integrity.json'),JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output)); if(hashDiff.length||Object.values(output.indices).some(x=>x.bad.length))process.exitCode=1;
