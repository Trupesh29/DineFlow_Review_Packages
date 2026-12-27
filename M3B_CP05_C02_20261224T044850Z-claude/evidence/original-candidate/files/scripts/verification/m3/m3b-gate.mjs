/** Judging an M3B run: which evidence counts, and what is wrong with it. No test is started here. */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const SOURCES = ['apps', 'packages', 'scripts', 'tests'];
const NOT_SOURCE = new Set(['node_modules', 'dist', 'generated', 'test-results', 'playwright-report', '.vite', 'coverage']);

/** One hash over everything that is built or executed; line endings do not count, because Git changes them. */
export function fingerprintSource(root) {
  const files = readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(json|ya?ml|[cm]?[jt]s)$/.test(e.name))
    .map((e) => e.name);
  const walk = (dir) => {
    for (const e of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (NOT_SOURCE.has(e.name) || e.name.startsWith('.env')) continue;
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (e.isFile()) files.push(rel);
    }
  };
  SOURCES.forEach(walk);
  const lines = files.sort().map((f) => `${sha256(readFileSync(path.join(root, f)).toString('latin1').replaceAll('\r\n', '\n'))}  ${f}`);
  return { fingerprint: sha256(lines.join('\n')), files: lines.length };
}

/** Evidence names the run and the source it belongs to, and carries a hash of its own content. */
export function writeEvidence(dir, identity, suite, { startedAt, exit, checks }) {
  const body = { runId: identity.runId, fingerprint: identity.fingerprint, suite, startedAt, finishedAt: new Date().toISOString(), exit, checks };
  writeFileSync(path.join(dir, `${suite}.json`), JSON.stringify({ sha256: sha256(JSON.stringify(body)), ...body }, null, 1));
}

function readEvidence(dir, suite, identity, problem) {
  const file = path.join(dir, `${suite}.json`);
  if (!existsSync(file)) return void problem('INCOMPLETE', `${suite}: the suite left no result`);
  let evidence;
  try {
    const { sha256: hash, ...body } = JSON.parse(readFileSync(file, 'utf8'));
    if (hash !== sha256(JSON.stringify(body)) || !Array.isArray(body.checks) || !body.checks.every((c) => c?.file && c.name && c.status)) throw new Error('altered');
    evidence = body;
  } catch {
    return void problem('INCOMPLETE', `${suite}: the result cannot be read or was altered`);
  }
  if (evidence.suite !== suite || evidence.runId !== identity.runId) return void problem('STALE', `${suite}: the result belongs to run ${evidence.runId}, not to this one`);
  if (evidence.fingerprint !== identity.fingerprint) return void problem('STALE', `${suite}: the result was made with other source code`);
  if (!(evidence.startedAt >= identity.startedAt)) return void problem('STALE', `${suite}: the result is older than this run`);
  return evidence;
}

/** @returns {{ problems: Array<{ kind: string, detail: string }>, required: Array<{ id: string, checks: number, passed: boolean }>, totals: Record<string, number> }} */
export function judge({ dir, identity, suites, required }) {
  const problems = [];
  const problem = (kind, detail) => problems.push({ kind, detail });
  const results = [];
  const unusable = new Set();
  for (const suite of suites) {
    const evidence = readEvidence(dir, suite.id, identity, problem);
    if (!evidence) {
      unusable.add(suite.id);
      continue;
    }
    const seen = new Set();
    for (const c of evidence.checks) {
      const key = `${c.file} > ${c.name}`;
      if (seen.has(key)) problem('DUPLICATE', `${suite.id}: ${key}`);
      seen.add(key);
      if (c.status === 'failed') problem('FAILED', `${suite.id}: ${key}`);
      else if (c.status !== 'passed') problem('SKIPPED', `${suite.id}: ${key} (${c.status})`);
      if (!(c.file in suite.files)) problem('UNREGISTERED', `${suite.id}: ${key}`);
      results.push({ suite: suite.id, ...c });
    }
    for (const [file, expected] of Object.entries(suite.files)) {
      const found = evidence.checks.filter((c) => c.file === file).length;
      if (found < expected) problem('MISSING', `${suite.id}: ${file} ran ${found} of ${expected} registered checks`);
      if (found > expected) problem('UNREGISTERED', `${suite.id}: ${file} ran ${found} checks, ${expected} are registered`);
    }
    if (evidence.exit !== 0 && evidence.checks.every((c) => c.status === 'passed')) problem('INCOMPLETE', `${suite.id}: the suite ended with exit code ${evidence.exit} although no check failed`);
  }
  const verdicts = Object.entries(required).map(([id, bindings]) => {
    let passed = bindings.length > 0;
    let checks = 0;
    for (const b of bindings) {
      const matching = results.filter((r) => r.suite === b.suite && r.file === b.file && r.name.includes(b.text));
      checks += matching.length;
      if (matching.length !== b.checks) {
        passed = false;
        if (!unusable.has(b.suite)) problem('MISSING', `${id}: found ${matching.length} of ${b.checks} checks "${b.text || 'any'}" in ${b.file}`);
      }
      if (matching.some((r) => r.status !== 'passed')) passed = false;
    }
    if (!passed) problem('NOT_PROVEN', id);
    return { id, checks, passed };
  });
  const count = (status) => results.filter((r) => r.status === status).length;
  return { problems, required: verdicts, totals: { checks: results.length, passed: count('passed'), failed: count('failed'), other: results.length - count('passed') - count('failed') } };
}
