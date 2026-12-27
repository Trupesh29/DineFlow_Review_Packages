import { execSync } from 'node:child_process';
import process from 'node:process';
import { ROOT } from './verify-m2g-env.mjs';
import { runIndependentScenarios } from './verify-m2g-scenario.mjs';

async function main() {
  console.log('[verify:m2g:smoke] 1/2 Running ownership & cleanup negative tests...');
  execSync('node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs', { cwd: ROOT, stdio: 'inherit' });

  console.log('[verify:m2g:smoke] 2/2 Running independent scenarios T1 + T8...');
  await runIndependentScenarios(['T1', 'T8']);
  console.log('[verify:m2g:smoke] PASS');
}

main().catch((err) => {
  console.error('[verify:m2g:smoke] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
