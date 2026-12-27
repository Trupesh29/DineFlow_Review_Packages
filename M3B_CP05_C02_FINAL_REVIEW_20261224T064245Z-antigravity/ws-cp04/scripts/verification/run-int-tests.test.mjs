import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildDiagnosticProvenance,
  DIAGNOSTIC_SELECTORS,
  parseRunnerArgs,
  runIntegration,
  writeDiagnosticManifest,
} from './run-int-tests.mjs';

class FakeRegistry {
  constructor(runId) {
    this.runId = runId;
    this.cleaned = false;
  }
  async cleanupAll() {
    this.cleaned = true;
    return { ok: true, errors: [] };
  }
}

class FailingCleanupRegistry extends FakeRegistry {
  async cleanupAll() {
    this.cleaned = true;
    return { ok: false, errors: ['drop_failed'] };
  }
}

test('HS01: no selector preserves exact nine-file default invocation and full-gate semantics', async () => {
  const parsed = parseRunnerArgs([]);
  assert.equal(parsed.mode, 'FULL_DEFAULT');
  assert.equal(parsed.selector, null);
  assert.equal(parsed.selectedFile, null);
  assert.equal(parsed.command, 'pnpm --filter @dineflow/api test:int:raw');
  assert.equal(parsed.scope, 'FULL_INTEGRATION');
  assert.equal(parsed.acceptanceEligible, true);

  const calls = [];
  const res = await runIntegration([], {
    env: {},
    ResourceRegistry: FakeRegistry,
    provisionOwnedDisposableDatabase: ({ dbName, runId }) => ({
      dbName,
      runId,
      secret: 'a'.repeat(64),
    }),
    run: (cmd, env) => calls.push({ cmd, env }),
  });

  assert.equal(res.mode, 'FULL_DEFAULT');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].cmd, 'pnpm --filter @dineflow/api prisma:migrate:deploy');
  assert.equal(calls[1].cmd, 'pnpm --filter @dineflow/api test:int:raw');
  assert.equal(calls[1].env.DINEFLOW_DIAGNOSTIC_TIMING, '');
  assert.equal(calls[1].env.DINEFLOW_DIAGNOSTIC_SELECTOR, '');
  assert.match(calls[1].env.DINEFLOW_VERIFY_OWNED_DB, /^dineflow_verify_int_/);
});

test('HS02: supported diagnostic selector resolves exact M2A file with unchanged Vitest flags', async () => {
  const parsed = parseRunnerArgs(['--diagnostic=m2a-seed']);
  assert.equal(parsed.mode, 'DIAGNOSTIC_ONLY');
  assert.equal(parsed.selector, 'm2a-seed');
  assert.equal(parsed.selectedFile, 'src/modules/restaurant/tests/m2a.int.test.ts');
  assert.equal(
    parsed.command,
    'pnpm --filter @dineflow/api exec vitest run --no-file-parallelism src/modules/restaurant/tests/m2a.int.test.ts',
  );
  assert.equal(parsed.acceptanceEligible, false);
  assert.equal(Object.keys(DIAGNOSTIC_SELECTORS).length, 1);

  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'df-s3stab-'));
  try {
    const calls = [];
    const res = await runIntegration(['--diagnostic=m2a-seed'], {
      env: {},
      rootDir: tmpRoot,
      ResourceRegistry: FakeRegistry,
      provisionOwnedDisposableDatabase: ({ dbName, runId }) => ({
        dbName,
        runId,
        secret: 'b'.repeat(64),
      }),
      run: (cmd, env) => calls.push({ cmd, env }),
    });
    assert.equal(res.mode, 'DIAGNOSTIC_ONLY');
    assert.equal(res.cleanupOk, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].cmd, parsed.command);
    assert.equal(calls[1].env.DINEFLOW_DIAGNOSTIC_TIMING, '1');
    assert.equal(calls[1].env.DINEFLOW_DIAGNOSTIC_SELECTOR, 'm2a-seed');
    assert.match(calls[1].env.DINEFLOW_VERIFY_OWNED_DB, /^dineflow_verify_diag_/);

    const manifestPath = path.join(tmpRoot, 'docs', 'evidence', 'diagnostic-runs', 'M2A', res.runId, 'diagnostic-manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.scope, 'DIAGNOSTIC_ONLY');
    assert.equal(manifest.acceptanceEligible, false);
    assert.equal(manifest.mandatoryIntegrationSatisfied, false);
    assert.equal(manifest.selectedFile, 'src/modules/restaurant/tests/m2a.int.test.ts');
    assert.equal(manifest.numericExitCode, 0);
    assert.equal(manifest.cleanupOk, true);
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('HS03: bad, mixed, repeated, unsupported or escaping selector args rejected before side effects', async () => {
  const badArgs = [
    ['--diagnostic'],
    ['--diagnostic='],
    ['--diagnostic=other'],
    ['--diagnostic=../m2a.int.test.ts'],
    ['--diagnostic=m2a-seed*'],
    ['--diagnostic=m2a-seed', '--diagnostic=m2a-seed'],
    ['--diagnostic=m2a-seed', '--extra'],
    ['src/modules/restaurant/tests/m2a.int.test.ts'],
    ['--reporter=json'],
    ['--diagnostic=m2a-seed;echo hi'],
  ];
  for (const args of badArgs) {
    assert.throws(() => parseRunnerArgs(args), /Unsupported|ambiguous/i, `Should reject: ${JSON.stringify(args)}`);
    let provisioned = false;
    await assert.rejects(() =>
      runIntegration(args, {
        env: {},
        provisionOwnedDisposableDatabase: () => {
          provisioned = true;
          throw new Error('should not provision');
        },
      }),
    );
    assert.equal(provisioned, false, `Must not provision for ${JSON.stringify(args)}`);
  }
});

test('HS04: diagnostic selector cannot combine with full-gate direct ownership context or bypass marker proof', async () => {
  let called = false;
  await assert.rejects(
    () =>
      runIntegration(['--diagnostic=m2a-seed'], {
        env: {
          DINEFLOW_VERIFY_RUN_ID: 'full-run-1',
          DINEFLOW_VERIFY_OWNED_DB: 'dineflow_verify_s3_test',
          DINEFLOW_VERIFY_OWNERSHIP_SECRET: 'c'.repeat(64),
          TEST_DATABASE_URL: 'postgresql://dineflow_test:dineflow_local_test@127.0.0.1:5435/dineflow_verify_s3_test?schema=public',
        },
        run: () => {
          called = true;
        },
      }),
    /cannot be combined with direct full-gate/i,
  );
  assert.equal(called, false);

  const prov = buildDiagnosticProvenance({
    runId: 'diag-1',
    dbName: 'dineflow_verify_diag_1',
    parsed: parseRunnerArgs(['--diagnostic=m2a-seed']),
    startedAtUtc: '2026-12-21T15:00:00.000Z',
    endedAtUtc: '2026-12-21T15:00:01.000Z',
    numericExitCode: 0,
    cleanupOk: true,
  });
  assert.equal(prov.scope, 'DIAGNOSTIC_ONLY');
  assert.equal(prov.acceptanceEligible, false);
  assert.equal(prov.mandatoryIntegrationSatisfied, false);

  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'df-s3stab-path-'));
  try {
    assert.throws(() => writeDiagnosticManifest(tmpRoot, '../escape', prov), /Invalid diagnostic runId/);
    const written = writeDiagnosticManifest(tmpRoot, 'diag-1', prov);
    assert.throws(() => writeDiagnosticManifest(tmpRoot, 'diag-1', prov), /EEXIST/);
    assert.ok(written.includes(path.join('docs', 'evidence', 'diagnostic-runs', 'M2A', 'diag-1')));
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('HS05: primary failure exit and cleanup failure both fail closed without masking primary error', async () => {
  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'df-s3stab-fail-'));
  try {
    const primaryErr = Object.assign(new Error('synthetic_test_failure'), { status: 1 });
    await assert.rejects(
      () =>
        runIntegration(['--diagnostic=m2a-seed'], {
          env: {},
          rootDir: tmpRoot,
          skipProcessExitCode: true,
          ResourceRegistry: FailingCleanupRegistry,
          provisionOwnedDisposableDatabase: ({ dbName, runId }) => ({ dbName, runId, secret: 'd'.repeat(64) }),
          run: (cmd) => {
            if (cmd.includes('vitest')) throw primaryErr;
          },
        }),
      (err) => err === primaryErr,
    );

    await assert.rejects(
      () =>
        runIntegration(['--diagnostic=m2a-seed'], {
          env: {},
          rootDir: tmpRoot,
          skipProcessExitCode: true,
          ResourceRegistry: FailingCleanupRegistry,
          provisionOwnedDisposableDatabase: ({ dbName, runId }) => ({ dbName, runId, secret: 'e'.repeat(64) }),
          run: () => {},
        }),
      /cleanup failed/i,
    );
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('HS06: passive timing helper in m2a.int.test.ts preserves 90s deadline, fixed labels, and original error semantics', () => {
  const src = readFileSync(path.resolve('apps/api/src/modules/restaurant/tests/m2a.int.test.ts'), 'utf8');
  assert.match(src, /DIAGNOSTIC_TIMING === '1'/);
  assert.match(src, /DIAGNOSTIC_SELECTOR === 'm2a-seed'/);
  assert.match(src, /performance\.now\(\)/);
  assert.match(src, /errorType: 'ERROR'/);
  assert.match(src, /throw err;/);
  assert.match(src, /\}, 90_000\);/);
  for (const step of [
    'dataset_validation',
    'delete_existing_ramanam',
    'seed_call_1',
    'seed_call_2',
    'verify_counts_and_water',
    'update_water_price',
    'seed_call_3',
    'verify_water_preserved',
  ]) {
    assert.ok(src.includes(`'${step}'`), `Missing fixed step label: ${step}`);
  }
  assert.doesNotMatch(src, /M2A_DIAG_TIMING.*password|M2A_DIAG_TIMING.*DATABASE_URL/i);
  assert.doesNotMatch(src, /err\.message/);
});
