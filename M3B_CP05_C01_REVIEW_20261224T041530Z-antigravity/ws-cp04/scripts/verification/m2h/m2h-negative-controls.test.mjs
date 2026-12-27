import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildRunId,
  createDbOwnershipProof,
  provisionOwnedDisposableDatabase,
  ResourceRegistry,
  toDbSuffix,
  verifyDbOwnershipMarker,
} from '../harness-lib.mjs';
import { verifyIndependentFinancialLedger } from './finance-verifier.mjs';
import {
  assertNoSensitiveLeaks,
  assertSafeArtifactPath,
  assertSafeM2EvidenceDir,
  createExclusiveRunDir,
  redactSensitiveText,
  validateEvidenceReuse,
  validateSha256File,
  verifyGitTags,
  writeJsonAtomic,
} from './provenance.mjs';
import { evaluateCoverageMatrix, loadAndValidateRegistry, selectTargetedRequirements } from './requirements-registry.mjs';
import { fingerprintDatabaseDual, reconcileResourceSnapshots } from './resource-audit.mjs';
import { assertStoragePreflight } from './storage-preflight.mjs';
import { parseVerifyM2Args, ROOT } from '../verify-m2.mjs';

function makeTmpDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('EI-01: run-directory collision rejects overwrite and rejects unsafe M2 dir paths', () => {
  const runId = '20261218T000000Z-collid01';
  const base = path.join(ROOT, 'docs/evidence/verification-runs/M2');
  const created = createExclusiveRunDir(base, runId, ROOT);
  try {
    assert.throws(() => createExclusiveRunDir(base, runId, ROOT), /Run directory collision/);
    assert.throws(() => assertSafeM2EvidenceDir(path.join(ROOT, 'docs/milestones/M2H', runId), ROOT), /historical directory/);
    assert.throws(() => assertSafeM2EvidenceDir(path.resolve(ROOT, '../outside'), ROOT), /escapes repo root/);
  } finally {
    rmSync(created, { recursive: true, force: true });
  }
});

test('EI-02 & EI-03 & EI-04: checksum, missing report, malformed manifest, and dirty/changed source attribution reject reuse', () => {
  const tmp = makeTmpDir('m2h-ei234-');
  try {
    const sample = path.join(tmp, 'data.txt');
    writeFileSync(sample, 'dineflow-m2h-proof\n', 'utf8');
    const badHash = 'f'.repeat(64);
    assert.throws(() => validateSha256File(sample, badHash), /Checksum mismatch/);

    const missing = validateEvidenceReuse({
      label: 'missing-test',
      manifestPath: path.join(tmp, 'nope.json'),
      expectedSourceSha: 'a'.repeat(40),
      currentHeadSha: 'a'.repeat(40),
    });
    assert.equal(missing.valid, false);
    assert.match(missing.reason, /manifest missing/);

    const malformed = path.join(tmp, 'malformed.json');
    writeFileSync(malformed, '{bad', 'utf8');
    assert.equal(
      validateEvidenceReuse({
        label: 'bad-json',
        manifestPath: malformed,
        expectedSourceSha: 'a'.repeat(40),
        currentHeadSha: 'a'.repeat(40),
      }).valid,
      false,
    );

    const goodMan = path.join(tmp, 'good.json');
    writeJsonAtomic(goodMan, { finalStatus: 'PASS', gitSha: 'a'.repeat(40), cleanup: { ok: true } });
    const changed = validateEvidenceReuse({
      label: 'changed-src',
      manifestPath: goodMan,
      expectedSourceSha: 'a'.repeat(40),
      currentHeadSha: 'b'.repeat(40),
      changedSinceExpected: ['apps/api/src/modules/billing/billing.service.ts'],
      impactGlobs: ['apps/api/src/modules/billing/'],
    });
    assert.equal(changed.valid, false);
    assert.match(changed.reason, /affected source changed/);

    const mismatchedSha = validateEvidenceReuse({
      label: 'wrong-sha',
      manifestPath: goodMan,
      expectedSourceSha: 'c'.repeat(40),
      currentHeadSha: 'c'.repeat(40),
    });
    assert.equal(mismatchedSha.valid, false);
    assert.match(mismatchedSha.reason, /sourceSha mismatch/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('EI-05: unsafe artifact path traversal and NUL byte rejection', () => {
  const tmp = makeTmpDir('m2h-path-');
  try {
    assert.throws(() => assertSafeArtifactPath('../escape.txt', tmp), /escapes allowed root/);
    assert.throws(() => assertSafeArtifactPath('bad\0name.txt', tmp), /NUL/);
    const okPath = assertSafeArtifactPath('logs/stage.log', tmp);
    assert.equal(okPath, path.join(tmp, 'logs/stage.log'));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('EI-07: dual-method fingerprint detects controlled disposable DB content mutation with identical row count', () => {
  const runId = buildRunId();
  const dbName = `dineflow_verify_m2h_ei07_${toDbSuffix(runId)}`.slice(0, 56);
  const registry = new ResourceRegistry(runId);
  try {
    provisionOwnedDisposableDatabase({
      registry,
      container: 'dineflow-postgres-test',
      user: 'dineflow_test',
      dbName,
      runId,
    });
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-postgres-test',
        'psql',
        '-U',
        'dineflow_test',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        "CREATE TABLE public.ei07_probe (id INT PRIMARY KEY, note TEXT); INSERT INTO public.ei07_probe VALUES (1, 'before');",
      ],
      { stdio: 'pipe' },
    );

    const fpBefore = fingerprintDatabaseDual('dineflow-postgres-test', 'dineflow_test', dbName);
    execFileSync(
      'docker',
      [
        'exec',
        'dineflow-postgres-test',
        'psql',
        '-U',
        'dineflow_test',
        '-d',
        dbName,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        "UPDATE public.ei07_probe SET note = 'after_same_row_count' WHERE id = 1;",
      ],
      { stdio: 'pipe' },
    );
    const fpAfter = fingerprintDatabaseDual('dineflow-postgres-test', 'dineflow_test', dbName);

    const rowBefore = fpBefore.tables['public.ei07_probe'];
    const rowAfter = fpAfter.tables['public.ei07_probe'];
    assert.equal(rowBefore.methodV1Pre.split('|')[0], '1');
    assert.equal(rowAfter.methodV1Pre.split('|')[0], '1');

    const recon = reconcileResourceSnapshots(
      { docker: {}, clusters: {}, tags: {}, historicalFiles: { mismatches: [] }, protectedDatabases: { target: fpBefore } },
      { docker: {}, clusters: {}, tags: {}, historicalFiles: { mismatches: [] }, protectedDatabases: { target: fpAfter } },
    );
    assert.equal(recon.passed, false);
    assert.ok(recon.diffs.some((d) => d.includes('TABLE_HASH_MISMATCH:target/public.ei07_probe')));
  } finally {
    registry.cleanupAll();
  }
});

test('EI-06 & EI-08 & EI-09 & EI-11: forged proof, reconciliation failure, storage shortage and tag mismatch fail closed', () => {
  // EI-09 storage shortage blocks before provisioning
  assert.throws(
    () =>
      assertStoragePreflight({
        drives: [{ drive: 'F', mount: 'F:\\', freeBytes: 100 * 1024 * 1024, totalBytes: 10 * 1024 ** 3 }],
      }),
    /Storage preflight blocked/,
  );

  // EI-11 simulated tag mismatch blocks acceptance
  assert.throws(
    () => verifyGitTags(ROOT, { 'm1-foundation-verified': '0'.repeat(40) }),
    /Verified Git tag integrity check failed/,
  );

  // EI-08 reconciliation mismatch marks diff & fails
  const badRecon = reconcileResourceSnapshots(
    { docker: { containers: ['c1'] }, clusters: {}, protectedDatabases: {}, tags: {}, historicalFiles: { mismatches: [] } },
    { docker: { containers: ['c1', 'leaked-m2h'] }, clusters: {}, protectedDatabases: {}, tags: {}, historicalFiles: { mismatches: [] } },
  );
  assert.equal(badRecon.passed, false);
  assert.ok(badRecon.diffs.includes('ADDED_CONTAINERS:leaked-m2h'));

  // EI-06 forged ownership proof rejects marker check cleanly
  const proof = createDbOwnershipProof('run-x', 'dineflow_verify_fake_x');
  assert.throws(
    () =>
      verifyDbOwnershipMarker({
        container: 'dineflow-postgres-test',
        user: 'dineflow_test',
        dbName: 'dineflow_verify_fake_x',
        runId: 'run-x',
        ownershipSecret: 'e'.repeat(64),
        expectedProofHash: proof.proofHash,
      }),
    /does not match expected proof hash/,
  );
});

test('EI-12: sensitive report fixture detected and redacted cleanly', () => {
  const dirtyFixture = JSON.stringify({
    dbUrl: 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/dineflow_verify_abc',
    cookie: 'df_staff_session=secret_tok_123; df_csrf=csrf_456',
    env: 'DINEFLOW_VERIFY_OWNERSHIP_SECRET=abcdef1234567890',
    pass: 'DineFlowDemo!2026',
  });
  assert.throws(() => assertNoSensitiveLeaks(dirtyFixture, 'synthetic-fixture'), /Sensitive data leak detected/);
  const clean = redactSensitiveText(dirtyFixture);
  assert.doesNotThrow(() => assertNoSensitiveLeaks(clean, 'redacted-fixture'));
  assert.equal(clean.includes('dineflow_local_test'), false);
  assert.equal(clean.includes('DineFlowDemo!2026'), false);
  assert.equal(clean.includes('secret_tok_123'), false);
});

test('Registry, CLI profiles/selectors, EI-10 interrupted state preservation and financial ledger tamper rejection', () => {
  const registry = loadAndValidateRegistry(path.join(ROOT, 'docs/milestones/M2H/requirements-registry.json'), ROOT);
  assert.equal(registry.domains.length, 12);

  // Unknown flags / invalid profiles / empty targeted / mismatched selectors reject cleanly
  assert.equal(parseVerifyM2Args([]).profile, 'acceptance');
  assert.throws(() => parseVerifyM2Args(['--profile', 'bogus']), /Invalid profile/);
  assert.throws(() => parseVerifyM2Args(['--bogus-flag']), /Unknown flag/);
  assert.throws(() => parseVerifyM2Args(['--profile', 'targeted']), /requires non-empty/);
  assert.throws(() => parseVerifyM2Args(['--profile', 'smoke', '--domain', 'finance']), /only valid with --profile targeted/);
  assert.throws(() => selectTargetedRequirements({ reqIds: ['NOPE-999'], registry }), /Unknown requirement selector/);
  assert.throws(() => selectTargetedRequirements({ domains: ['nope'], registry }), /Unknown domain selector/);

  // CLI subprocess rejects invalid profile cleanly with non-zero exit code
  const badCli = spawnSync(process.execPath, ['scripts/verification/verify-m2.mjs', '--profile', 'bogus'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.notEqual(badCli.status, 0);

  // EI-10 interrupted state preservation using atomic state writer on signal handler
  const tmpInt = makeTmpDir('m2h-ei10-');
  try {
    const stateFile = path.join(tmpInt, 'stage-state.json');
    const childCode = `
      import { writeJsonAtomic } from './scripts/verification/m2h/provenance.mjs';
      const f = ${JSON.stringify(stateFile)};
      writeJsonAtomic(f, { status: 'RUNNING' });
      process.once('SIGINT', () => {
        writeJsonAtomic(f, { status: 'INCOMPLETE', interruptedBy: 'SIGINT' });
        process.exit(130);
      });
      process.on('message', (m) => { if (m === 'SIMULATE_SIGINT') process.emit('SIGINT', 'SIGINT'); });
      process.send?.('READY');
      setInterval(() => {}, 1000);
    `;
    const runner = `
      import { spawn } from 'node:child_process';
      const c = spawn(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(childCode)}], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
      c.on('message', (m) => { if (m === 'READY') c.send('SIMULATE_SIGINT'); });
      c.on('close', (code) => { console.log('CHILD_EXIT=' + code); });
    `;
    const child = execFileSync(process.execPath, ['--input-type=module', '-e', runner], { cwd: ROOT, encoding: 'utf8' });
    const savedState = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(savedState.status, 'INCOMPLETE');
    assert.equal(savedState.interruptedBy, 'SIGINT');
    assert.match(child, /CHILD_EXIT=130/);
  } finally {
    rmSync(tmpInt, { recursive: true, force: true });
  }

  // Mandatory gap blocks coverage pass
  const gapEval = evaluateCoverageMatrix({
    registry,
    stageResults: [{ id: 'preflight', status: 'PASS' }],
  });
  assert.ok(gapEval.mandatoryBlockingGapsCount > 0);
  assert.equal(gapEval.summary.DEFERRED_APPROVED, 1);
  assert.equal(gapEval.summary.MANUAL_PENDING, 1);

  // Verify tampered financial ledger rejects cleanly
  const m2gMasterDir = path.join(ROOT, 'docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/machine-evidence');
  const tmpFin = makeTmpDir('m2h-fin-');
  try {
    const runDir = path.join(tmpFin, '20261218T083600Z-ae57ae37');
    mkdirSync(runDir);
    for (const f of ['scenario-results.json', 'financial-ledger.json', 'invariant-matrix.json']) {
      writeFileSync(path.join(runDir, f), readFileSync(path.join(m2gMasterDir, f), 'utf8'));
    }
    assert.doesNotThrow(() => verifyIndependentFinancialLedger(runDir));

    const tampered = JSON.parse(readFileSync(path.join(runDir, 'financial-ledger.json'), 'utf8'));
    tampered.masterTotals.actual.payableMinor = '999999';
    writeFileSync(path.join(runDir, 'financial-ledger.json'), JSON.stringify(tampered));
    assert.throws(() => verifyIndependentFinancialLedger(runDir), /mismatch/);
  } finally {
    rmSync(tmpFin, { recursive: true, force: true });
  }
});
