import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { finalizeMasterCleanup, validateMasterReports, validateResponsiveReport } from './report-contract.mjs';

const runId='20261217T000000Z-abcdef12';
const sha='a'.repeat(40);
function setup() {
  const parent=mkdtempSync(path.join(os.tmpdir(),'m2g-contract-'));
  const dir=path.join(parent,runId);
  mkdirSync(dir);
  const common={schemaVersion:1,sourceSha:sha,runId,observedAt:new Date().toISOString(),status:'PASS'};
  const save=(name,value)=>writeFileSync(path.join(dir,name),JSON.stringify(value));
  const cps=Array.from({length:9},(_,i)=>({id:`CP0${i+1}`,status:'PASS',durationMs:1}));
  const perSessionChecks=['T1','T2','T3','T4-A','T4-B','T5','T6-A','T6-B','T7','T8'].map((key)=>({expected:{key},observed:key==='T8'?null:{bill_status:'SETTLED'}}));
  save('scenario-results.json',{...common,runType:'CONCURRENT_MASTER_SIMULATION',checkpoints:cps});
  save('financial-ledger.json',{...common,perSessionChecks,masterTotals:{expected:{payableMinor:'10'},actual:{payableMinor:'10',effectivePaidMinor:'10'},discrepancyMinor:'0'}});
  save('invariant-matrix.json',{...common,invariants:Object.fromEntries(Array.from({length:10},(_,i)=>[`INV-${String(i+1).padStart(2,'0')}`,{status:i===8?'NOT_RUN':'PASS',checkpointRefs:['CP01'],...(i===8?{cleanup:'PENDING_RUNNER'}:{})}])) ,diagnostics:{pageErrors:[],consoleErrors:[],expectedConsoleErrors:[],http5xx:[]}});
  save('responsive-qa-results.json',{...common,expectedChecks:24,totalChecks:24,results:Array.from({length:24},(_,i)=>({role:'role',viewport:String(i),status:'PASS'})),diagnostics:{pageErrors:[],consoleErrors:[],expectedConsoleErrors:[],http5xx:[]}});
  return {dir,save,dispose:()=>rmSync(parent,{recursive:true,force:true})};
}

test('valid observed report contracts and post-cleanup finalization',()=>{
  const f=setup();
  try { assert.doesNotThrow(()=>validateMasterReports(f.dir)); assert.doesNotThrow(()=>validateResponsiveReport(f.dir)); finalizeMasterCleanup(f.dir,{ok:true}); const matrix=JSON.parse(readFileSync(path.join(f.dir,'invariant-matrix.json'))); assert.equal(matrix.invariants['INV-09'].status,'PASS'); }
  finally { f.dispose(); }
});
test('missing, malformed and incomplete reports fail closed',()=>{
  const f=setup();
  try { f.save('financial-ledger.json',{bad:true}); assert.throws(()=>validateMasterReports(f.dir)); f.save('financial-ledger.json','bad json'); assert.throws(()=>validateMasterReports(f.dir)); }
  finally { f.dispose(); }
});
test('console error and missing checkpoint fail closed',()=>{
  const f=setup();
  try { const m=JSON.parse(readFileSync(path.join(f.dir,'invariant-matrix.json'))); m.diagnostics.consoleErrors.push('deliberate'); f.save('invariant-matrix.json',m); assert.throws(()=>validateMasterReports(f.dir)); m.diagnostics.consoleErrors=[]; f.save('invariant-matrix.json',m); const s=JSON.parse(readFileSync(path.join(f.dir,'scenario-results.json'))); s.checkpoints.pop(); f.save('scenario-results.json',s); assert.throws(()=>validateMasterReports(f.dir)); }
  finally { f.dispose(); }
});
test('cleanup failure cannot finalize PASS',()=>{
  const f=setup();
  try { assert.throws(()=>finalizeMasterCleanup(f.dir,{ok:false})); }
  finally { f.dispose(); }
});
