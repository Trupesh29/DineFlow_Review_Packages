import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { runIndependentScenarios } from './verify-m2g-scenario.mjs';
import { ROOT } from './verify-m2g-env.mjs';

test('owned cleanup failure produces a FAIL manifest and rejects the aggregate', async () => {
  const parent=mkdtempSync(path.join(ROOT,'.verification-cache','m2g-cleanup-contract-'));
  const evidenceDir=path.join(parent,'20261217T000000Z-abcdef12');
  mkdirSync(evidenceDir);
  const env={runId:path.basename(evidenceDir),evidenceDir,dbName:'dineflow_verify_contract',baseUrl:'http://127.0.0.1:0',screenshotDir:path.join(evidenceDir,'screenshots'),cleanup:async()=>({ok:false,errors:['injected owned cleanup failure']}),evaluateOverallStatus:({cleanupResult})=>cleanupResult.ok?'PASS':'FAIL'};
  try {
    await assert.rejects(runIndependentScenarios(['T1','T2'],{createEnvironment:async()=>env,executePlaywright:()=>{},validateReport:()=>{}}),/cleanup\/status gate/);
    const manifest=JSON.parse(readFileSync(path.join(evidenceDir,'manifest.json'),'utf8'));
    assert.equal(manifest.finalStatus,'FAIL');
    assert.equal(manifest.scenarioId,'T1');
    const script=`import {runIndependentScenarios} from './scripts/verification/m2g/verify-m2g-scenario.mjs'; const env=${JSON.stringify(env.runId)}; runIndependentScenarios(['T1'],{createEnvironment:async()=>({runId:env,evidenceDir:${JSON.stringify(evidenceDir)},dbName:'dineflow_verify_contract',cleanup:async()=>({ok:false,errors:['injected']}),evaluateOverallStatus:()=> 'FAIL'}),executePlaywright:()=>{},validateReport:()=>{}}).catch(()=>process.exitCode=1);`;
    const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:ROOT,encoding:'utf8'});
    assert.equal(child.status,1,child.stderr);
  } finally { rmSync(parent,{recursive:true,force:true}); }
});
