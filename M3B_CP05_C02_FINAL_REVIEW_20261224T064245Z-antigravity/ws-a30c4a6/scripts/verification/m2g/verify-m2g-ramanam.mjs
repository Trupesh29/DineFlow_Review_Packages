import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createM2gEnvironment, ROOT } from './verify-m2g-env.mjs';
import { finalizeMasterCleanup, validateMasterReports } from './report-contract.mjs';

export async function runMasterM2gVerification({ skipOwnershipTests = false, evidenceRootDir } = {}) {
  if (!skipOwnershipTests) {
    console.log('[verify:m2g:ramanam] Stage 1/2: Running M2G ownership & cleanup negative tests...');
    execSync('node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs', {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }

  console.log('[verify:m2g:ramanam] Stage 2/2: Provisioning shared owned Ramanam environment for Concurrent Master Simulation...');
  let m2gEnv = null;
  let stageError = null;
  try {
    m2gEnv = await createM2gEnvironment({
      ...(evidenceRootDir ? { evidenceRootDir } : {}),
      dbPrefix: 'dineflow_verify_m2g_master',
      containerPrefix: 'dineflow-m2g-master',
      includeSecondaryKitchen: true,
    });

    execSync(
      `pnpm exec playwright test tests/e2e/m2g/m2g-master.spec.ts --workers=1 --output="${path.join(m2gEnv.evidenceDir, 'playwright-artifacts')}"`,
      {
        cwd: ROOT,
        env: {
          ...process.env,
          BASE_URL: m2gEnv.baseUrl,
          VERIFY_DB_NAME: m2gEnv.dbName,
          M2G_SHOT_DIR: m2gEnv.screenshotDir,
          M2G_REPORT_DIR: m2gEnv.evidenceDir,
        },
        stdio: 'inherit',
      },
    );
    validateMasterReports(m2gEnv.evidenceDir);
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2g:ramanam] MASTER FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    if (m2gEnv) {
      const cleanup = await m2gEnv.cleanup();
      if (!stageError && cleanup?.ok) {
        try { finalizeMasterCleanup(m2gEnv.evidenceDir, cleanup); }
        catch (error) { stageError = error; }
      }
      const finalStatus = m2gEnv.evaluateOverallStatus({ stageError, cleanupResult: cleanup });
      const manifest = {
        runId: m2gEnv.runId,
        database: m2gEnv.dbName,
        cleanup,
        finalStatus,
        ...(m2gEnv.topology ? { topology: m2gEnv.topology } : {}),
      };
      writeFileSync(path.join(m2gEnv.evidenceDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
      console.log(`[verify:m2g:ramanam] Evidence: ${path.relative(ROOT, m2gEnv.evidenceDir)} | Final Status: ${finalStatus}`);
      if (finalStatus !== 'PASS' && !stageError) {
        stageError = new Error(`Fail-closed cleanup/status gate returned ${finalStatus}`);
      }
    }
  }

  if (stageError) throw stageError;
  return { status: 'PASS' };
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('verify-m2g-ramanam.mjs')) {
  const skipOwnershipTests = process.argv.includes('--skip-ownership');
  runMasterM2gVerification({ skipOwnershipTests }).catch((err) => {
    console.error('[verify:m2g:ramanam] FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
