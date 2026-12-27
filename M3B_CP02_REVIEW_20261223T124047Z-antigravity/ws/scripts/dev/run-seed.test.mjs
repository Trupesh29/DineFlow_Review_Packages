import assert from 'node:assert/strict';
import test from 'node:test';
import { REPOSITORY_ROOT } from './load-local-env.mjs';
import { runSeed } from './run-seed.mjs';

test('seed wrapper executes the compiled seed entry point directly with the intended environment', () => {
  let invocation;
  const env = { NODE_ENV: 'test', DATABASE_URL: 'postgresql://test-only' };
  const result = runSeed({
    seedPath: 'seed-fixture.js',
    env,
    spawnSync: (...args) => {
      invocation = args;
      return { status: 0, error: undefined };
    },
  });

  assert.deepEqual(invocation, [process.execPath, ['seed-fixture.js'], {
    cwd: REPOSITORY_ROOT,
    env,
    stdio: 'inherit',
    windowsHide: true,
  }]);
  assert.equal(result.status, 0);
});

test('seed wrapper propagates a child failure exit code', () => {
  const previousExitCode = process.exitCode;
  try {
    const result = runSeed({ spawnSync: () => ({ status: 17, error: undefined }) });
    assert.equal(result.status, 17);
    assert.equal(process.exitCode, 17);
  } finally {
    if (previousExitCode === undefined) delete process.exitCode;
    else process.exitCode = previousExitCode;
  }
});
