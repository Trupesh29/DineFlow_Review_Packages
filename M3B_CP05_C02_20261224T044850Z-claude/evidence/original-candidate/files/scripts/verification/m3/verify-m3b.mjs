/**
 * The M3B gate (M3-RES-02, M3-G-RES-01, M3-G-RES-02): runs every registered M3B check on this source, in resources of its
 * own, and exits 0 only if all of them ran now, passed, and left nothing behind.
 *
 *   M3B_QR_DECODER=<module exporting decode(png)> node scripts/verification/m3/verify-m3b.mjs [--out <dir>] [--repository <dir>]
 *   node scripts/verification/m3/verify-m3b.mjs --plant=<fault>     the same gate on three small checks with one fault planted
 *
 * Needs installed dependencies, a generated Prisma client, Docker and the running test database server. Results go to --out
 * (by default a new folder in the system's temporary directory), never into the repository.
 */
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildRunId, ResourceRegistry } from '../harness-lib.mjs';
import { fingerprintSource, judge, writeEvidence } from './m3b-gate.mjs';
import { REQUIRED, SUITES } from './m3b-registry.mjs';
import { captureProtected, compareProtected, LABEL, leftovers, runSuite } from './m3b-suites.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PLANTS = Object.freeze(['none', 'missing', 'skipped', 'failed', 'duplicate', 'incomplete', 'stale-run', 'stale-source', 'leftover']);
const FIXTURE = 'scripts/verification/m3/m3b-planted.fixture.mjs';

/** The smallest complete run: three checks and one disposable network, so that every fault passes through the real gate. */
function planted(fault) {
  return {
    suites: [{ id: 'planted', kind: 'node', files: { [FIXTURE]: 3 }, env: { M3B_PLANT: fault } }],
    required: { 'PLANT-01': [1, 2, 3].map((n) => ({ suite: 'planted', file: FIXTURE, text: `planted check ${n}`, checks: 1 })) },
  };
}

function options(argv) {
  const out = { plant: null, out: null, repository: ROOT };
  for (let i = 0; i < argv.length; i += 1) {
    const plant = /^--plant=(.+)$/.exec(argv[i])?.[1];
    if (plant && PLANTS.includes(plant)) out.plant = plant;
    else if ((argv[i] === '--out' || argv[i] === '--repository') && argv[i + 1]) out[argv[i].slice(2)] = path.resolve(argv[(i += 1)]);
    else throw new Error(`Unknown argument "${argv[i]}"`);
  }
  return out;
}

async function main() {
  const { plant, out, repository } = options(process.argv.slice(2));
  const { suites, required } = plant ? planted(plant) : { suites: SUITES, required: REQUIRED };
  const runId = buildRunId();
  const identity = { runId, startedAt: new Date().toISOString(), ...fingerprintSource(ROOT) };
  const dir = out ?? path.join(os.tmpdir(), 'dineflow-m3b-gate', runId);
  mkdirSync(dir, { recursive: true });
  const registry = new ResourceRegistry(runId);
  const extra = [];
  const say = (text) => process.stdout.write(`${text}\n`);
  say(`M3B gate run ${runId}, source ${identity.fingerprint.slice(0, 16)} (${identity.files} files)`);

  const before = plant ? null : await captureProtected(repository);
  let left = null;
  try {
    if (plant) {
      const own = `dineflow-m3b-gate-${runId.toLowerCase()}`;
      const create = (name) => execFileSync('docker', ['network', 'create', '--label', `${LABEL}=${runId}`, name], { stdio: 'ignore' });
      registry.registerNetwork(own);
      create(own);
      if (plant === 'leftover') create((left = `${own}-forgotten`)); // deliberately unknown to the cleanup
    } else {
      execSync('pnpm build', { cwd: ROOT, stdio: 'ignore' });
    }
    for (const suite of suites.filter((s) => s.kind !== 'resources')) {
      const startedAt = new Date().toISOString();
      try {
        const result = await runSuite(suite, { root: ROOT, dir, runId, registry });
        const as = { ...identity };
        if (plant === 'stale-run') as.runId = '20260101T000000Z-00000000';
        if (plant === 'stale-source') as.fingerprint = '0'.repeat(64);
        if (plant === 'duplicate') result.checks.push(result.checks[0]);
        if (plant !== 'incomplete') writeEvidence(dir, as, suite.id, { startedAt, ...result });
        say(`  ${suite.id}: ${result.checks.filter((c) => c.status === 'passed').length} of ${result.checks.length} passed`);
      } catch (err) {
        extra.push({ kind: 'INCOMPLETE', detail: `${suite.id}: ${err instanceof Error ? err.message.split('\n')[0] : 'could not be run'}` });
        say(`  ${suite.id}: could not be run`);
      }
    }
  } catch (err) {
    extra.push({ kind: 'INCOMPLETE', detail: `preparation: ${err instanceof Error ? err.message.split('\n')[0] : 'failed'}` });
  }

  // Always, whatever happened above.
  const cleanup = await registry.cleanupAll();
  for (const e of cleanup.errors) extra.push({ kind: 'CLEANUP_FAILED', detail: e });
  const remaining = leftovers(runId);
  for (const r of remaining) extra.push({ kind: 'LEFTOVER', detail: r });
  if (!plant) {
    const startedAt = new Date().toISOString();
    const differences = before.problem ? [before.problem] : compareProtected(before, await captureProtected(repository));
    for (const d of differences) extra.push({ kind: 'PROTECTED_CHANGED', detail: d });
    const check = (name, ok) => ({ file: 'reconciliation', name, status: ok ? 'passed' : 'failed' });
    writeEvidence(dir, identity, 'resources', {
      startedAt, exit: differences.length || remaining.length ? 1 : 0,
      checks: [check('protected databases, containers, volumes, networks, files and refs are unchanged', !differences.length), check('nothing of this run is left', !remaining.length && cleanup.ok)],
    });
  }
  if (fingerprintSource(ROOT).fingerprint !== identity.fingerprint) extra.push({ kind: 'SOURCE_CHANGED', detail: 'the source changed while the gate was running' });

  const verdict = judge({ dir, identity, suites, required });
  const problems = [...extra, ...verdict.problems];
  const passed = problems.length === 0;
  writeFileSync(path.join(dir, 'gate.json'), JSON.stringify({ ...identity, finishedAt: new Date().toISOString(), plant, passed, totals: verdict.totals, required: verdict.required, problems, cleanup }, null, 1));
  if (left) execFileSync('docker', ['network', 'rm', left], { stdio: 'ignore' }); // the planted fault itself, after the verdict
  say(`${verdict.totals.passed} of ${verdict.totals.checks} checks passed; ${verdict.required.filter((r) => r.passed).length} of ${verdict.required.length} requirements proven; cleaned up: ${Object.values(cleanup.cleaned).flat().filter((x) => typeof x === 'string').join(', ') || 'nothing to clean'}`);
  for (const p of problems) say(`${p.kind}: ${p.detail}`);
  say(passed ? 'M3B GATE PASSED' : 'M3B GATE FAILED');
  say(`Results: ${dir}`);
  process.exitCode = passed ? 0 : 1;
}

main().catch((err) => {
  process.stdout.write(`M3B GATE FAILED: ${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
