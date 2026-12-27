import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildRunId } from './harness-lib.mjs';
import { verifyIndependentFinancialLedger } from './m2h/finance-verifier.mjs';
import {
  assertNoSensitiveLeaks,
  captureGitProvenance,
  redactSensitiveText,
  validateEvidenceReuse,
  writeJsonAtomic,
} from './m2h/provenance.mjs';
import { evaluateCoverageMatrix, loadAndValidateRegistry, selectTargetedRequirements } from './m2h/requirements-registry.mjs';
import { captureResourceSnapshot, reconcileResourceSnapshots } from './m2h/resource-audit.mjs';
import { assertStoragePreflight } from './m2h/storage-preflight.mjs';
import { createExclusiveRunDir } from './m2h/provenance.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, '..', '..');
export const VALID_PROFILES = new Set(['smoke', 'targeted', 'acceptance', 'full']);
export const MANDATORY_ACCEPTANCE_STAGES = Object.freeze([
  'preflight',
  'm2_unit_and_negative_controls',
  'm1_foundation_complete',
  'altorder_integration',
  'm2g_concurrent_master',
  'm2g_responsive_and_a11y',
  'm2f_upgrade',
  'm2d_browser',
  'm2e_browser',
  'm2f_browser',
  'm2g_isolated_scenarios',
  'post_run_reconciliation',
]);
const REGISTRY_REL = 'docs/milestones/M2H/requirements-registry.json';
const M2G_FROZEN_SHA = '6a4a8da890d3a818154bc6830bd54cfe97249bd4';

const HISTORICAL_REUSE_CATALOG = Object.freeze({
  m2f_upgrade: {
    label: 'M2F populated database upgrade',
    manifestRel: 'docs/evidence/verification-runs/M2F_UPGRADE/20261217T153140Z-fe12082c/manifest.json',
    expectedSourceSha: '3a434b097b3581638b7743f019f360c9eda8f7e0',
    impactGlobs: ['apps/api/prisma/migrations/', 'apps/api/prisma/schema.prisma', 'scripts/verification/verify-m2f-upgrade.mjs'],
  },
  m2d_browser: {
    label: 'M2D Ramanam browser lifecycle',
    manifestRel: 'docs/evidence/verification-runs/M2D_RAMANAM/20261218T095134Z-51cc592f/manifest.json',
    expectedSourceSha: M2G_FROZEN_SHA,
    impactGlobs: ['apps/api/src/', 'apps/guest/src/', 'apps/operations/src/', 'infrastructure/verification/', 'tests/e2e/m2d-operations.spec.ts', 'scripts/verification/verify-m2d-ramanam.mjs'],
  },
  m2e_browser: {
    label: 'M2E Ramanam billing & settlement browser',
    manifestRel: 'docs/evidence/verification-runs/M2E_RAMANAM/20261218T095645Z-559b7afd/manifest.json',
    expectedSourceSha: M2G_FROZEN_SHA,
    impactGlobs: ['apps/api/src/modules/billing/', 'apps/guest/src/', 'apps/operations/src/features/cashier-billing/', 'infrastructure/verification/', 'tests/e2e/m2e-billing-settlement.spec.ts', 'scripts/verification/verify-m2e-ramanam.mjs'],
  },
  m2f_browser: {
    label: 'M2F Ramanam exceptions & closure browser',
    manifestRel: 'docs/evidence/verification-runs/M2F_RAMANAM/20261218T095220Z-15528263/manifest.json',
    expectedSourceSha: M2G_FROZEN_SHA,
    impactGlobs: ['apps/api/src/', 'apps/guest/src/', 'apps/operations/src/', 'infrastructure/verification/', 'tests/e2e/m2f-exceptions-recovery-closure.spec.ts', 'scripts/verification/verify-m2f-ramanam.mjs'],
  },
});

const ISOLATED_M2G_SCENARIOS = Object.freeze({
  T1: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T194407Z-4b0c21be/manifest.json',
  T2: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T194633Z-c2776bd5/manifest.json',
  T3: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T194813Z-edf2527f/manifest.json',
  T4: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T195327Z-a12b0786/manifest.json',
  T5: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T195554Z-00c2af2c/manifest.json',
  T6: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T195800Z-4002d25a/manifest.json',
  T7: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T200028Z-c9f3f764/manifest.json',
  T8: 'docs/evidence/verification-runs/M2G_RAMANAM/20261217T200236Z-403ac334/manifest.json',
});

export function parseVerifyM2Args(argv = []) {
  let profile = 'acceptance';
  const reqs = [];
  const domains = [];
  let help = false;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--dry-run') {
      dryRun = true;
      continue;
    }
    if (arg === '--profile') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --profile');
      profile = next.trim();
      continue;
    }
    if (arg.startsWith('--profile=')) {
      profile = arg.slice('--profile='.length).trim();
      continue;
    }
    if (arg === '--req') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --req');
      reqs.push(...next.split(',').map((s) => s.trim()).filter(Boolean));
      continue;
    }
    if (arg.startsWith('--req=')) {
      reqs.push(...arg.slice('--req='.length).split(',').map((s) => s.trim()).filter(Boolean));
      continue;
    }
    if (arg === '--domain') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --domain');
      domains.push(...next.split(',').map((s) => s.trim()).filter(Boolean));
      continue;
    }
    if (arg.startsWith('--domain=')) {
      domains.push(...arg.slice('--domain='.length).split(',').map((s) => s.trim()).filter(Boolean));
      continue;
    }
    throw new Error(`Unknown flag or argument: "${arg}"`);
  }

  if (!VALID_PROFILES.has(profile)) {
    throw new Error(`Invalid profile "${profile}". Allowed: ${[...VALID_PROFILES].join(', ')}`);
  }
  if (profile === 'targeted' && reqs.length === 0 && domains.length === 0) {
    throw new Error('Targeted profile requires non-empty --req or --domain selector');
  }
  if (profile !== 'targeted' && (reqs.length > 0 || domains.length > 0)) {
    throw new Error(`--req and --domain selectors are only valid with --profile targeted (got "${profile}")`);
  }

  return { profile, reqs, domains, help, dryRun };
}

export function decideVerifyM2FinalStatus({ interruptedSignal, dryRun, primaryError, cleanupError, policyEligible, matrix }) {
  if (interruptedSignal) return 'INCOMPLETE';
  if (dryRun) return 'DRY_RUN';
  if (primaryError || cleanupError || (policyEligible && !matrix.acceptanceEligible)) return 'FAIL';
  return 'PASS';
}

function runShellLogged(command, logPath, activeChildren, timeoutMs = 4500_000) {
  return new Promise((resolve) => {
    const started = Date.now();
    const chunks = [];
    const shell = process.platform === 'win32' ? 'cmd.exe' : 'sh';
    const args = process.platform === 'win32' ? ['/d', '/s', '/c', command] : ['-lc', command];
    const child = spawn(shell, args, { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    activeChildren.add(child);

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (process.platform === 'win32') {
          execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          child.kill('SIGKILL');
        }
      } catch {
        // ignore
      }
    }, timeoutMs);

    const onData = (stream, buf) => {
      const safe = redactSensitiveText(buf.toString('utf8'));
      chunks.push(safe);
      stream.write(safe);
    };
    child.stdout.on('data', (d) => onData(process.stdout, d));
    child.stderr.on('data', (d) => onData(process.stderr, d));

    child.once('close', (code, signal) => {
      clearTimeout(timer);
      activeChildren.delete(child);
      const output = chunks.join('');
      writeFileSync(logPath, output, 'utf8');
      resolve({
        exitCode: timedOut ? 124 : code ?? 1,
        signal: signal ?? null,
        timedOut,
        durationMs: Date.now() - started,
        output,
      });
    });
  });
}

function extractEvidenceDirFromOutput(output) {
  const matches = [...String(output).matchAll(/(?:Evidence:|manifest & log written to)\s*(docs[\\/]+evidence[\\/]+verification-runs[\\/]+[^\s|]+)/gi)];
  if (matches.length === 0) return null;
  const rawRel = matches.at(-1)[1].replaceAll('\\', '/');
  return path.resolve(ROOT, rawRel);
}

function validateChildManifest(evidenceDir, { requireAllM1Stages = false } = {}) {
  if (!evidenceDir) throw new Error('Child verification run did not emit an evidence directory');
  const manifestPath = path.join(evidenceDir, 'manifest.json');
  if (!existsSync(manifestPath)) throw new Error(`Child manifest missing: ${manifestPath}`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const status = manifest.finalStatus ?? manifest.status;
  if (status !== 'PASS') throw new Error(`Child manifest status is "${status}" (expected PASS)`);
  if (manifest.cleanup && manifest.cleanup.ok !== true) throw new Error('Child owned cleanup.ok is not true');
  if (requireAllM1Stages) {
    const expectedStages = [1, 2, 3, 4, 5, 7];
    const stageMap = new Map((manifest.stages ?? []).map((s) => [s.stage, s]));
    for (const num of expectedStages) {
      const st = stageMap.get(num);
      if (!st || st.status !== 'PASS') throw new Error(`M1 stage ${num} did not PASS (${st?.status ?? 'MISSING'})`);
    }
  }
  return manifest;
}

export async function runVerifyM2({
  argv = process.argv.slice(2),
  evidenceBaseDir = path.join(ROOT, 'docs/evidence/verification-runs/M2'),
} = {}) {
  const opts = parseVerifyM2Args(argv);
  if (opts.help) {
    console.log('Usage: pnpm verify:m2 [--profile smoke|targeted|acceptance|full] [--req ID1,ID2] [--domain DOM1,DOM2] [--dry-run]');
    return { status: 'HELP' };
  }

  const registryPath = path.join(ROOT, REGISTRY_REL);
  const registry = loadAndValidateRegistry(registryPath, ROOT);
  let selectedReqs = null;
  if (opts.profile === 'targeted') {
    const picked = selectTargetedRequirements({ reqIds: opts.reqs, domains: opts.domains, registry });
    selectedReqs = new Set(picked.map((r) => r.id));
  }

  const runId = buildRunId();
  const evidenceDir = createExclusiveRunDir(evidenceBaseDir, runId, ROOT);
  const logsDir = path.join(evidenceDir, 'logs');
  mkdirSync(logsDir, { recursive: true });

  const statePath = path.join(evidenceDir, 'stage-state.json');
  const activeChildren = new Set();
  let interruptedSignal = null;
  const stageResults = [];
  const startedAt = new Date().toISOString();

  const persistState = (overallStatus, extra = {}) => {
    writeJsonAtomic(statePath, {
      schemaVersion: 1,
      runId,
      profile: opts.profile,
      freezeEligible: extra.freezeEligibleByPolicy === true,
      startedAt,
      updatedAt: new Date().toISOString(),
      overallStatus,
      stages: stageResults,
      ...extra,
    });
  };

  persistState('RUNNING');

  const onSignal = (sig) => {
    interruptedSignal = sig;
    for (const child of activeChildren) {
      try {
        if (process.platform === 'win32') {
          execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          child.kill('SIGTERM');
        }
      } catch {
        // ignore
      }
    }
    persistState('INCOMPLETE', { interruptedBy: sig });
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  let provenance = null;
  let storageResult = null;
  let beforeSnap = null;
  let afterSnap = null;
  let reconResult = null;
  let financialProof = null;
  let primaryError = null;
  let cleanupError = null;

  let finalStatus = 'PASS';
  try {
    // Stage 1: Preflight & Baseline
    const tPre = Date.now();
    storageResult = assertStoragePreflight({ repoRoot: ROOT });
    provenance = captureGitProvenance(ROOT);
    beforeSnap = await captureResourceSnapshot(ROOT, { includeHistoricalFiles: true });
    stageResults.push({
      id: 'preflight',
      status: 'PASS',
      durationMs: Date.now() - tPre,
      details: { headSha: provenance.headSha, isDirtyTracked: provenance.isDirtyTracked, storageOk: storageResult.passed },
    });
    persistState('RUNNING');

    if (opts.dryRun) {
      finalStatus = 'DRY_RUN';
      return { status: 'DRY_RUN', runId, evidenceDir };
    }

    const changedSinceFrozen = provenance.headSha === M2G_FROZEN_SHA
      ? []
      : execFileSync('git', ['diff', '--name-only', `${M2G_FROZEN_SHA}..HEAD`], { cwd: ROOT, encoding: 'utf8' })
          .trim()
          .split(/\r?\n/)
          .filter(Boolean);

    const runStage = async (id, command, { timeoutMs = 4500_000, requireChildManifest = false, requireAllM1Stages = false, postCheck = null } = {}) => {
      if (interruptedSignal) throw new Error(`Aborted due to signal ${interruptedSignal}`);
      console.log(`\n[verify:m2] >>> Stage "${id}": ${command}`);
      const logFile = path.join(logsDir, `${id}.log`);
      const res = await runShellLogged(command, logFile, activeChildren, timeoutMs);
      let childEvidence = null;
      let childManifest = null;
      if (res.exitCode !== 0) {
        stageResults.push({ id, status: 'FAIL', exitCode: res.exitCode, durationMs: res.durationMs, logRel: `logs/${id}.log` });
        persistState('RUNNING');
        throw new Error(`Stage "${id}" failed with exit code ${res.exitCode}`);
      }
      if (requireChildManifest) {
        childEvidence = extractEvidenceDirFromOutput(res.output);
        childManifest = validateChildManifest(childEvidence, { requireAllM1Stages });
      }
      let extra = {};
      if (postCheck) {
        extra = (await postCheck({ childEvidence, childManifest, output: res.output })) ?? {};
      }
      stageResults.push({
        id,
        status: 'PASS',
        exitCode: 0,
        durationMs: res.durationMs,
        childRunId: childManifest?.runId ?? null,
        logRel: `logs/${id}.log`,
        ...extra,
      });
      persistState('RUNNING');
    };

    if (opts.profile === 'smoke') {
      await runStage('static_smoke', 'pnpm typecheck && pnpm lint && pnpm build');
      await runStage(
        'm2_unit_and_negative_controls',
        'pnpm test:dev-config && node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs scripts/verification/m2g/report-contract.test.mjs scripts/verification/m2h/m2h-negative-controls.test.mjs',
      );
      await runStage('m2g_smoke', 'pnpm verify:m2g:smoke');
    } else if (opts.profile === 'targeted') {
      const selectedList = registry.requirements.filter((r) => selectedReqs.has(r.id));
      const neededBindings = new Set(selectedList.flatMap((r) => r.stageBindings ?? []));
      if (neededBindings.has('m2_unit_and_negative_controls') || neededBindings.has('verification_integrity')) {
        await runStage(
          'm2_unit_and_negative_controls',
          'pnpm test:dev-config && node --test scripts/verification/m2g/*.test.mjs scripts/verification/m2h/*.test.mjs scripts/verification/harness-safety.test.mjs scripts/verification/m1-tls.test.mjs',
        );
      }
      if (neededBindings.has('m1_foundation_complete') || neededBindings.has('altorder_integration')) {
        await runStage('altorder_integration', 'node scripts/verification/run-int-tests-altorder.mjs', { requireChildManifest: true });
      }
      if (neededBindings.has('m2g_concurrent_master')) {
        await runStage('m2g_concurrent_master', 'pnpm verify:m2g:ramanam', {
          requireChildManifest: true,
          postCheck: ({ childEvidence }) => {
            financialProof = verifyIndependentFinancialLedger(childEvidence);
            return { payableMinor: financialProof.observedSummary.payableMinor };
          },
        });
      }
      if (neededBindings.has('m2g_responsive_and_a11y')) {
        await runStage('m2g_responsive_and_a11y', 'pnpm verify:m2g:responsive', { requireChildManifest: true });
      }
    } else {
      // acceptance or full
      await runStage(
        'm2_unit_and_negative_controls',
        'pnpm test:dev-config && node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs scripts/verification/m2g/report-contract.test.mjs scripts/verification/m2g/actor-diagnostics.test.mjs scripts/verification/m2g/verify-m2g-scenario-contract.test.mjs scripts/verification/m2h/*.test.mjs scripts/verification/m1-tls.test.mjs',
      );
      await runStage('m1_foundation_complete', 'pnpm verify:m1', {
        timeoutMs: 10_800_000,
        requireChildManifest: true,
        requireAllM1Stages: true,
      });
      await runStage('altorder_integration', 'node scripts/verification/run-int-tests-altorder.mjs', {
        timeoutMs: 3_600_000,
        requireChildManifest: true,
      });
      await runStage('m2g_concurrent_master', 'pnpm verify:m2g:ramanam', {
        timeoutMs: 1_800_000,
        requireChildManifest: true,
        postCheck: ({ childEvidence }) => {
          financialProof = verifyIndependentFinancialLedger(childEvidence);
          return { payableMinor: financialProof.observedSummary.payableMinor, receipts: financialProof.observedSummary.effectiveReceipts };
        },
      });
      await runStage('m2g_responsive_and_a11y', 'pnpm verify:m2g:responsive', {
        timeoutMs: 1_200_000,
        requireChildManifest: true,
      });

      if (opts.profile === 'full') {
        await runStage('m2f_upgrade', 'node scripts/verification/verify-m2f-upgrade.mjs', { requireChildManifest: true });
        await runStage('m2d_browser', 'pnpm verify:m2d:ramanam', { requireChildManifest: true });
        await runStage('m2e_browser', 'pnpm verify:m2e:ramanam', { requireChildManifest: true });
        await runStage('m2f_browser', 'pnpm verify:m2f:ramanam', { requireChildManifest: true });
        await runStage('m2g_isolated_scenarios', 'pnpm verify:m2g:scenario -- --scenario T1,T2,T3,T4,T5,T6,T7,T8');
      } else {
        // acceptance validates unaffected historical reuse strictly; executes fresh if invalidated
        for (const [key, cfg] of Object.entries(HISTORICAL_REUSE_CATALOG)) {
          const check = validateEvidenceReuse({
            label: cfg.label,
            manifestPath: path.join(ROOT, cfg.manifestRel),
            expectedSourceSha: cfg.expectedSourceSha,
            currentHeadSha: provenance.headSha,
            changedSinceExpected: changedSinceFrozen,
            impactGlobs: cfg.impactGlobs,
            dirtyTrackedFiles: provenance.dirtyTrackedFiles,
          });
          if (check.valid) {
            stageResults.push({ id: key, status: 'REUSED_VALID', childRunId: check.runId, sourceSha: cfg.expectedSourceSha });
            persistState('RUNNING');
          } else {
            const cmdMap = {
              m2f_upgrade: 'node scripts/verification/verify-m2f-upgrade.mjs',
              m2d_browser: 'pnpm verify:m2d:ramanam',
              m2e_browser: 'pnpm verify:m2e:ramanam',
              m2f_browser: 'pnpm verify:m2f:ramanam',
            };
            await runStage(key, cmdMap[key], { requireChildManifest: true });
          }
        }
        // Validate isolated T1..T8 runs against M2G_FROZEN_SHA
        let allIsolatedValid = true;
        const isolatedImpacts = ['apps/api/src/', 'apps/guest/src/', 'apps/operations/src/', 'infrastructure/verification/', 'scripts/verification/m2g/', 'scripts/verification/harness-lib.mjs', 'tests/e2e/m2g/scenarios/', 'tests/e2e/m2g/fixtures/'];
        for (const [tId, manRel] of Object.entries(ISOLATED_M2G_SCENARIOS)) {
          const chk = validateEvidenceReuse({
            label: `Isolated ${tId}`,
            manifestPath: path.join(ROOT, manRel),
            expectedSourceSha: null,
            currentHeadSha: provenance.headSha,
            changedSinceExpected: changedSinceFrozen,
            impactGlobs: isolatedImpacts,
            dirtyTrackedFiles: provenance.dirtyTrackedFiles,
          });
          if (!chk.valid) {
            allIsolatedValid = false;
            break;
          }
        }
        if (allIsolatedValid) {
          stageResults.push({ id: 'm2g_isolated_scenarios', status: 'REUSED_VALID', scenarios: Object.keys(ISOLATED_M2G_SCENARIOS), sourceSha: M2G_FROZEN_SHA });
          persistState('RUNNING');
        } else {
          await runStage('m2g_isolated_scenarios', 'pnpm verify:m2g:scenario -- --scenario T1,T2,T3,T4,T5,T6,T7,T8');
        }
      }
    }
  } catch (err) {
    primaryError = err;
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    try {
      if (beforeSnap && !opts.dryRun) {
        afterSnap = await captureResourceSnapshot(ROOT, { includeHistoricalFiles: true });
        reconResult = reconcileResourceSnapshots(beforeSnap, afterSnap);
        stageResults.push({
          id: 'post_run_reconciliation',
          status: reconResult.passed ? 'PASS' : 'FAIL',
          diffsCount: reconResult.diffs.length,
        });
        if (!reconResult.passed) {
          cleanupError = new Error(`Resource reconciliation detected diffs: ${reconResult.diffs.join('; ')}`);
        }
      }
    } catch (cErr) {
      cleanupError = cErr;
    }

    const policyEligible = opts.profile === 'acceptance' || opts.profile === 'full';
    const matrix = evaluateCoverageMatrix({
      registry,
      stageResults,
      selectedRequirementIds: selectedReqs,
      requiredStageIds: policyEligible ? MANDATORY_ACCEPTANCE_STAGES : [],
      profile: opts.profile,
    });
    finalStatus = decideVerifyM2FinalStatus({ interruptedSignal, dryRun: opts.dryRun, primaryError, cleanupError, policyEligible, matrix });

    const report = {
      schemaVersion: 1,
      runId,
      profile: opts.profile,
      freezeEligibleByPolicy: policyEligible && !provenance?.isDirtyTracked && finalStatus === 'PASS' && matrix.acceptanceEligible,
      status: finalStatus,
      startedAt,
      finishedAt: new Date().toISOString(),
      provenance,
      storagePreflight: storageResult,
      financialReconciliation: financialProof,
      resourceReconciliation: reconResult,
      coverageSummary: matrix.summary,
      mandatoryBlockingGapsCount: matrix.mandatoryBlockingGapsCount,
      acceptanceEligible: matrix.acceptanceEligible,
      stages: stageResults,
      primaryError: primaryError ? String(primaryError instanceof Error ? primaryError.message : primaryError) : null,
      cleanupError: cleanupError ? String(cleanupError instanceof Error ? cleanupError.message : cleanupError) : null,
    };

    const reportSerialized = JSON.stringify(report);
    assertNoSensitiveLeaks(reportSerialized, 'manifest.json');
    writeJsonAtomic(path.join(evidenceDir, 'coverage-matrix.json'), matrix);
    if (reconResult) writeJsonAtomic(path.join(evidenceDir, 'resource-reconciliation.json'), { ...reconResult, before: beforeSnap, after: afterSnap });
    writeJsonAtomic(path.join(evidenceDir, 'manifest.json'), report);
    persistState(finalStatus, { freezeEligibleByPolicy: report.freezeEligibleByPolicy, acceptanceEligible: matrix.acceptanceEligible });
    console.log(`\n[verify:m2] Evidence: ${path.relative(ROOT, evidenceDir)} | Final Status: ${finalStatus}`);

    if (finalStatus !== 'PASS' && finalStatus !== 'DRY_RUN' && !primaryError) {
      primaryError = cleanupError ?? new Error(`verify:m2 ended with status ${finalStatus}`);
    }
  }

  if (primaryError || cleanupError) {
    throw primaryError ?? cleanupError;
  }
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('verify-m2.mjs')) {
  runVerifyM2().catch((err) => {
    console.error('[verify:m2] FAILED:', redactSensitiveText(err instanceof Error ? err.message : String(err)));
    process.exit(1);
  });
}
