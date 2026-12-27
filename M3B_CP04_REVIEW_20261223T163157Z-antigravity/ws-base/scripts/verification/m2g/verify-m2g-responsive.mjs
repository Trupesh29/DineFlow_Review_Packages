import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createM2gEnvironment, ROOT } from './verify-m2g-env.mjs';
import { validateResponsiveReport } from './report-contract.mjs';

export async function runResponsiveQa({ evidenceRootDir } = {}) {
  console.log('[verify:m2g:responsive] Provisioning fresh owned Ramanam environment for Responsive QA...');
  let m2gEnv = null;
  let stageError = null;
  try {
    m2gEnv = await createM2gEnvironment({
      ...(evidenceRootDir ? { evidenceRootDir } : {}),
      dbPrefix: 'dineflow_verify_m2g_resp',
      containerPrefix: 'dineflow-m2g-resp',
      includeSecondaryKitchen: false,
    });

    execSync(
      `pnpm exec playwright test tests/e2e/m2g/m2g-responsive.spec.ts --workers=1 --output="${path.join(m2gEnv.evidenceDir, 'playwright-artifacts')}"`,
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
    validateResponsiveReport(m2gEnv.evidenceDir);
  } catch (err) {
    stageError = err;
    console.error(`[verify:m2g:responsive] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    if (m2gEnv) {
      const cleanup = await m2gEnv.cleanup();
      const finalStatus = m2gEnv.evaluateOverallStatus({ stageError, cleanupResult: cleanup });
      writeFileSync(
        path.join(m2gEnv.evidenceDir, 'manifest.json'),
        JSON.stringify({ runType: 'RESPONSIVE_QA', runId: m2gEnv.runId, database: m2gEnv.dbName, cleanup, finalStatus, ...(m2gEnv.topology ? { topology: m2gEnv.topology } : {}) }, null, 2),
        'utf8',
      );
      console.log(`[verify:m2g:responsive] Evidence: ${path.relative(ROOT, m2gEnv.evidenceDir)} | Final Status: ${finalStatus}`);
      if (finalStatus !== 'PASS' && !stageError) {
        stageError = new Error(`Fail-closed cleanup/status gate returned ${finalStatus}`);
      }
    }
  }

  if (stageError) throw stageError;
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('verify-m2g-responsive.mjs')) {
  runResponsiveQa().catch((err) => {
    console.error('[verify:m2g:responsive] FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
