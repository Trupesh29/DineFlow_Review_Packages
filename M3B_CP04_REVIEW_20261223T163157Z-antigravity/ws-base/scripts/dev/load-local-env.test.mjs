import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadLocalDevelopmentEnv } from './load-local-env.mjs';

const ENV_KEYS = ['NODE_ENV', 'DATABASE_URL', 'TEST_DATABASE_URL', 'PORT'];

function withEnv(values, action) {
  const before = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, values);
  try {
    return action();
  } finally {
    for (const key of ENV_KEYS) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key];
    }
  }
}

function withEnvFile(contents, action) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'dineflow-env-test-'));
  const envPath = path.join(directory, '.env');
  writeFileSync(envPath, contents, 'utf8');
  try {
    return action(envPath);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('development env fills missing values without overriding explicit process values', () =>
  withEnvFile(
    'NODE_ENV=development\nPORT=5177\nDATABASE_URL=postgresql://test:unused@127.0.0.1:5435/dineflow_verify_env_loader?schema=public\n',
    (envPath) =>
      withEnv({ NODE_ENV: 'development', PORT: '3987' }, () => {
        const result = loadLocalDevelopmentEnv({ envPath });
        assert.equal(result.loaded, true);
        assert.equal(process.env.PORT, '3987');
        assert.equal(process.env.DATABASE_URL, 'postgresql://test:unused@127.0.0.1:5435/dineflow_verify_env_loader?schema=public');
      }),
  ),
);

test('test configuration never inherits the persistent development database URL', () =>
  withEnvFile('NODE_ENV=development\nDATABASE_URL=postgresql://dev:unused@127.0.0.1:5434/dineflow_ramanam?schema=public\n', (envPath) =>
    withEnv(
      {
        NODE_ENV: 'test',
        TEST_DATABASE_URL: 'postgresql://test:unused@127.0.0.1:5435/dineflow_verify_env_loader?schema=public',
      },
      () => {
        const result = loadLocalDevelopmentEnv({ envPath });
        assert.equal(result.loaded, false);
        assert.equal(process.env.DATABASE_URL, undefined);
      },
    ),
  ),
);

test('production configuration is never supplemented from the local env file', () =>
  withEnvFile('DATABASE_URL=postgresql://dev:unused@127.0.0.1:5434/dineflow_ramanam?schema=public\n', (envPath) =>
    withEnv(
      { NODE_ENV: 'production', DATABASE_URL: 'postgresql://prod:secret@db.example.invalid/dineflow' },
      () => {
        const result = loadLocalDevelopmentEnv({ envPath });
        assert.equal(result.loaded, false);
        assert.equal(process.env.DATABASE_URL, 'postgresql://prod:secret@db.example.invalid/dineflow');
      },
    ),
  ),
);
