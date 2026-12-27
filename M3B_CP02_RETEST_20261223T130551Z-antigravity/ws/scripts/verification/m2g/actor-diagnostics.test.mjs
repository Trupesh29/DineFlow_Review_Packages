import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { attachDiagnosticsListeners, getM2gConfig, writeM2gReport } from '../../../tests/e2e/m2g/actors/actor-harness.ts';

test('production listener distinguishes narrow expected controls and detects deliberate console errors',()=>{
  const page=new EventEmitter();
  const sink={pageErrors:[],consoleErrors:[],expectedConsoleErrors:[],http5xx:[]};
  attachDiagnosticsListeners(page,'Master-G7',sink);
  page.emit('console',{type:()=> 'error',text:()=> 'Failed to load resource: the server responded with a status of 401 (Unauthorized)',location:()=>({url:'http://127.0.0.1/api/v1/guest/session'})});
  page.emit('console',{type:()=> 'error',text:()=> "WebSocket connection to 'ws://127.0.0.1/socket.io/' failed: net::ERR_INTERNET_DISCONNECTED",location:()=>({url:'http://127.0.0.1/assets/app.js'})});
  page.emit('console',{type:()=> 'error',text:()=> 'deliberate JavaScript console error',location:()=>({url:'http://127.0.0.1/assets/app.js'})});
  assert.equal(sink.expectedConsoleErrors.length,2);
  assert.equal(sink.consoleErrors.length,1);
  assert.match(sink.consoleErrors[0],/deliberate/);
  page.emit('response', {
    status: () => 504,
    request: () => ({ method: () => 'GET' }),
    url: () => 'http://127.0.0.1:8080/api/v1/kitchen/tasks?credential=do-not-record',
    headers: () => ({ 'x-request-id': 'a'.repeat(32) }),
  });
  assert.match(sink.http5xx[0], /HTTP 504 GET \/api\/v1\/kitchen\/tasks requestId=a{32}/);
  assert.doesNotMatch(sink.http5xx[0], /do-not-record/);
});

test('report directory is required, owned, canonical and paired with screenshots',()=>{
  const old={M2G_REPORT_DIR:process.env.M2G_REPORT_DIR,M2G_SHOT_DIR:process.env.M2G_SHOT_DIR,VERIFY_DB_NAME:process.env.VERIFY_DB_NAME};
  const runId=`20261217T000000Z-${Math.random().toString(16).slice(2,10).padEnd(8,'0')}`;
  const dir=path.resolve('docs/evidence/verification-runs/M2G_RAMANAM',runId);
  mkdirSync(path.join(dir,'screenshots'),{recursive:true});
  try {
    process.env.VERIFY_DB_NAME='dineflow_verify_test';
    delete process.env.M2G_REPORT_DIR;
    process.env.M2G_SHOT_DIR=path.join(dir,'screenshots');
    assert.throws(()=>getM2gConfig(),/required/);
    process.env.M2G_REPORT_DIR=path.resolve('.verification-cache');
    assert.throws(()=>getM2gConfig(),/run-owned/);
    process.env.M2G_REPORT_DIR=dir;
    assert.equal(getM2gConfig().reportDir,dir);
    assert.throws(()=>writeM2gReport(dir,'../escape.json',{}),/Unsafe/);
    assert.throws(()=>writeM2gReport(path.join(dir,'missing'),'report.json',{}));
  } finally {
    for(const [key,value] of Object.entries(old)) { if(value===undefined) delete process.env[key]; else process.env[key]=value; }
    rmSync(dir,{recursive:true,force:true});
  }
});
