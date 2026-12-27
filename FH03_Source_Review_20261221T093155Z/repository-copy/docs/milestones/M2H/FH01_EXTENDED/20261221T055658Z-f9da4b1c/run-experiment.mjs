import { spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createM2gEnvironment, ROOT } from '../../../../../scripts/verification/m2g/verify-m2g-env.mjs';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const block = process.argv[2];
const stages = {
  A: [{ label: 'sustained-kitchen', mode: 'A', durationMs: 600_000 }],
  B: [
    { label: 'master-topology-transition', mode: 'B_PRE', durationMs: 180_000 },
    { label: 'responsive-topology-transition', mode: 'B_PRE', durationMs: 180_000 },
    { label: 'isolated-t1-after-transitions', mode: 'B_T1', durationMs: 90_000 },
  ],
  C: [{ label: 'six-role-idle-resume', mode: 'C', durationMs: 600_000 }],
};
if (!stages[block]) throw new Error('Expected diagnostic block A, B, or C');

async function execute(stage, index) {
  let env = null;
  let error = null;
  const result = { block, index, ...stage, startedAt: new Date().toISOString() };
  try {
    env = await createM2gEnvironment({
      dbPrefix: `dineflow_verify_m2h_${block.toLowerCase()}${index}`,
      containerPrefix: `dineflow-m2h-${block.toLowerCase()}${index}`,
    });
    Object.assign(result, { runId: env.runId, dbName: env.dbName, containerName: env.containerName,
      httpPort: env.httpPort, apiPort: env.apiPort, evidenceDir: path.relative(ROOT, env.evidenceDir) });
    console.log(`[F-H01 ${block}.${index}] ${stage.label} started; run=${env.runId}, proxy=${env.httpPort}, api=${env.apiPort}`);
    const logPath = path.join(env.evidenceDir, 'reliability-playwright.log');
    const fd = openSync(logPath, 'wx');
    let code = null;
    try {
      code = await new Promise((resolve, reject) => {
        const outputPath = path.join(env.evidenceDir, 'playwright-artifacts').replaceAll("'", "''");
        const command = `pnpm.cmd exec playwright test tests/e2e/m2g/m2g-reliability-diagnostic.spec.ts --workers=1 --output '${outputPath}'`;
        const child = spawn('powershell.exe', ['-NoProfile', '-Command', command], {
          cwd: ROOT,
          env: { ...process.env, BASE_URL: env.baseUrl, VERIFY_DB_NAME: env.dbName,
            M2G_SHOT_DIR: env.screenshotDir, M2G_REPORT_DIR: env.evidenceDir,
            M2G_RELIABILITY_MODE: stage.mode,
            M2G_RELIABILITY_DURATION_MS: String(stage.durationMs) },
          stdio: ['ignore', fd, fd], windowsHide: true,
        });
        child.once('error', reject);
        child.once('close', (exitCode) => resolve(exitCode));
      });
    } finally { closeSync(fd); }
    result.playwrightExit = code;
    result.playwrightLog = path.relative(ROOT, logPath);
    const reportPath = path.join(env.evidenceDir, 'reliability-diagnostic.json');
    if (code !== 0) throw new Error(`Diagnostic Playwright exited ${code}`);
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    if (report.status !== 'PASS' || report.http5xx?.length || report.pageErrors?.length) {
      throw new Error('Diagnostic report did not pass its browser-path assertions');
    }
    result.browserReport = { status: report.status, samples: report.samples.length,
      http5xx: report.http5xx.length, t1Status: report.t1?.status ?? null,
      stationIsolation: report.stationIsolation, resumedAt: report.resumedAt ?? null };
  } catch (err) {
    error = err;
    result.error = err instanceof Error ? err.message : String(err);
  } finally {
    if (env) {
      result.cleanup = await env.cleanup();
      result.proxyLogBytes = statSync(env.proxyLogPath).size;
      result.healthLogBytes = statSync(env.healthLogPath).size;
      if (!result.cleanup?.ok) error = error ?? new Error('Owned cleanup or diagnostic capture failed');
    }
    result.finishedAt = new Date().toISOString();
    writeFileSync(path.join(ownDir, `experiment-${block}-${index}.json`), JSON.stringify(result, null, 2) + '\n');
    console.log(`[F-H01 ${block}.${index}] ${error ? 'FAIL' : 'PASS'}; run=${result.runId ?? 'none'}; cleanup=${result.cleanup?.ok ?? 'none'}`);
  }
  if (error) throw error;
  return result;
}

const outcomes = [];
for (const [index, stage] of stages[block].entries()) outcomes.push(await execute(stage, index + 1));
writeFileSync(path.join(ownDir, `experiment-${block}-summary.json`), JSON.stringify({
  block, status: 'PASS', outcomes, finishedAt: new Date().toISOString(),
}, null, 2) + '\n');
