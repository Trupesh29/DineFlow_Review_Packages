import { execSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { buildRunId, ResourceRegistry } from '../harness-lib.mjs';
import { prepareApiRuntime } from './api-runtime.mjs';
import { createM2gEnvironment, ROOT } from './verify-m2g-env.mjs';
import { validateScenarioReport } from './report-contract.mjs';

function parseScenarioArg() {
  const idx = process.argv.findIndex((a) => a === '--scenario');
  const eqArg = process.argv.find((a) => a.startsWith('--scenario='));
  const raw = eqArg ? eqArg.slice('--scenario='.length) : idx >= 0 ? process.argv[idx + 1] : process.env.M2G_SCENARIO || 'T1';
  const list = (raw || 'T1')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  for (const s of list) {
    if (!/^T[1-8]$/.test(s)) {
      throw new Error(`Invalid M2G scenario "${s}". Expected T1..T8.`);
    }
  }
  return list;
}

export async function runIndependentScenarios(scenarios = ['T1'], { evidenceRootDir, createEnvironment = createM2gEnvironment, executePlaywright = execSync, validateReport = validateScenarioReport, apiRuntime = null } = {}) {
  const results = [];
  let overallError = null;

  for (const scenarioId of scenarios) {
    console.log(`[verify:m2g:scenario] Provisioning fresh owned environment for ${scenarioId}...`);
    let m2gEnv = null;
    let stageError = null;
    try {
      m2gEnv = await createEnvironment({
        ...(evidenceRootDir ? { evidenceRootDir } : {}),
        dbPrefix: `dineflow_verify_m2g_${scenarioId.toLowerCase()}`,
        containerPrefix: `dineflow-m2g-${scenarioId.toLowerCase()}`,
        includeSecondaryKitchen: true,
        ...(apiRuntime ? { apiRuntime } : {}),
      });

      executePlaywright(
        `pnpm exec playwright test tests/e2e/m2g/m2g-scenarios.spec.ts --workers=1 --output="${path.join(m2gEnv.evidenceDir, 'playwright-artifacts')}"`,
        {
          cwd: ROOT,
          env: {
            ...process.env,
            BASE_URL: m2gEnv.baseUrl,
            VERIFY_DB_NAME: m2gEnv.dbName,
            M2G_SHOT_DIR: m2gEnv.screenshotDir,
            M2G_REPORT_DIR: m2gEnv.evidenceDir,
            M2G_SCENARIO: scenarioId,
          },
          stdio: 'inherit',
        },
      );
      validateReport(m2gEnv.evidenceDir, scenarioId);
    } catch (err) {
      stageError = err;
      overallError = overallError ?? err;
      console.error(`[verify:m2g:scenario] ${scenarioId} FAILED: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      if (m2gEnv) {
        const cleanup = await m2gEnv.cleanup();
        const finalStatus = m2gEnv.evaluateOverallStatus({ stageError, cleanupResult: cleanup });
        const summary = {
          scenarioId,
          runId: m2gEnv.runId,
          database: m2gEnv.dbName,
          cleanup,
          finalStatus,
          ...(m2gEnv.topology ? { topology: m2gEnv.topology } : {}),
          ...(m2gEnv.proxyLogPath ? { proxyDiagnostics: {
            path: path.relative(ROOT, m2gEnv.proxyLogPath),
            bytes: statSync(m2gEnv.proxyLogPath).size,
          } } : {}),
          ...(m2gEnv.healthLogPath ? { infrastructureDiagnostics: {
            path: path.relative(ROOT, m2gEnv.healthLogPath),
            bytes: statSync(m2gEnv.healthLogPath).size,
            eventsPath: path.relative(ROOT, m2gEnv.dockerEventsPath),
          } } : {}),
        };
        writeFileSync(path.join(m2gEnv.evidenceDir, 'manifest.json'), JSON.stringify(summary, null, 2), 'utf8');
        results.push(summary);
        console.log(`[verify:m2g:scenario] ${scenarioId} Evidence: ${path.relative(ROOT, m2gEnv.evidenceDir)} | Final Status: ${finalStatus}`);
        if (finalStatus !== 'PASS' && !overallError) {
          overallError = new Error(`Scenario ${scenarioId} cleanup/status gate returned ${finalStatus}`);
        }
      }
    }
    if (overallError) break;
  }

  if (overallError) throw overallError;
  return results;
}

/**
 * CLI: one run-owned Linux API runtime is prepared for all selected scenarios and removed in
 * `finally`. Every scenario still gets its own fresh database, network and containers.
 */
export async function runScenarioCli(list, { prepareRuntime = prepareApiRuntime, run = runIndependentScenarios } = {}) {
  const runtimeRegistry = new ResourceRegistry(`${buildRunId()}`);
  let primaryError = null;
  let runtimeCleanup = null;
  const onSignal = (sig) => {
    console.error(`[verify:m2g:scenario] Received ${sig}; removing shared API runtime...`);
    void runtimeRegistry.cleanupAll().finally(() => process.exit(1));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    const apiRuntime = prepareRuntime({ runId: runtimeRegistry.runId, registry: runtimeRegistry, root: ROOT });
    await run(list, { apiRuntime });
  } catch (err) {
    primaryError = err;
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    runtimeCleanup = await runtimeRegistry.cleanupAll();
    console.log(`[verify:m2g:scenario] Shared API runtime cleanup: ${runtimeCleanup.ok ? 'PASS' : 'FAIL'} ${JSON.stringify(runtimeCleanup.cleaned.volumes)}`);
  }
  if (primaryError) throw primaryError;
  if (!runtimeCleanup.ok) throw new Error(`Shared API runtime cleanup failed: ${runtimeCleanup.errors.join('; ')}`);
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('verify-m2g-scenario.mjs')) {
  const list = parseScenarioArg();
  runScenarioCli(list).catch((err) => {
    console.error('[verify:m2g:scenario] FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
