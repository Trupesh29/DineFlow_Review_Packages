import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { ResourceRegistry, verifyDbOwnershipMarker } from '../harness-lib.mjs';
import { ROOT, TEST_DB_CONTAINER, TEST_DB_USER } from './verify-m2g-env.mjs';

const DEMO_STATE_PATH = path.join(ROOT, '.verification-cache', 'm2g-demo-state.json');

async function main() {
  if (!existsSync(DEMO_STATE_PATH)) {
    console.log('[demo:ramanam:stop] No active M2G demo runtime state found. Nothing to clean.');
    return;
  }

  const state = JSON.parse(readFileSync(DEMO_STATE_PATH, 'utf8'));
  const { runId, dbName, containerName, apiPid, runtimeDir, ownershipSecret, expectedProofHash } = state;

  console.log(`[demo:ramanam:stop] Stopping interactive demo run=${runId}...`);

  if (containerName) {
    try {
      execFileSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
    } catch {
      // already gone
    }
  }

  if (apiPid) {
    try {
      if (process.platform === 'win32') {
        execFileSync('taskkill', ['/PID', String(apiPid), '/F', '/T'], { stdio: 'ignore' });
      } else {
        process.kill(apiPid, 'SIGKILL');
      }
    } catch {
      // already gone
    }
  }

  const verification = verifyDbOwnershipMarker({
    container: TEST_DB_CONTAINER,
    user: TEST_DB_USER,
    dbName,
    runId,
    ownershipSecret,
    expectedProofHash,
  });

  if (verification.exists && !verification.verified) {
    throw new Error(`Refusing to drop unverified database "${dbName}"`);
  }

  const registry = new ResourceRegistry(runId);
  if (verification.exists) {
    registry.registerDatabase({
      container: TEST_DB_CONTAINER,
      user: TEST_DB_USER,
      dbName,
      ownershipSecret,
      expectedProofHash,
    });
  }

  const cleanup = await registry.cleanupAll();
  const errorCount = cleanup?.errors?.length ?? 0;
  if (errorCount === 0) {
    if (runtimeDir && existsSync(runtimeDir)) {
      rmSync(runtimeDir, { recursive: true, force: true });
    }
    rmSync(DEMO_STATE_PATH, { force: true });
  } else {
    throw new Error(`Demo cleanup reported ${errorCount} error(s): ${cleanup.errors.join(' | ')}`);
  }

  console.log(`[demo:ramanam:stop] Cleaned cleanly (db=${dbName}, errors=${errorCount}).`);
}

main().catch((err) => {
  console.error('[demo:ramanam:stop] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
