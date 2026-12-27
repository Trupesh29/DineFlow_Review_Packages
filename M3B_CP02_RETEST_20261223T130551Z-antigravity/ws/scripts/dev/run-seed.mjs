import { spawnSync as defaultSpawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalDevelopmentEnv, REPOSITORY_ROOT } from './load-local-env.mjs';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SEED_PATH = path.join(REPOSITORY_ROOT, 'apps/api/dist/database/seed.js');

export function runSeed({ seedPath = SEED_PATH, spawnSync = defaultSpawnSync, env = process.env } = {}) {
  const result = spawnSync(process.execPath, [seedPath], {
    cwd: REPOSITORY_ROOT,
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH) {
  loadLocalDevelopmentEnv();
  runSeed();
}
