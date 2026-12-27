import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

export const EXPECTED_VERIFIED_TAGS = Object.freeze({
  'm1-foundation-verified': '6fea9d5e71eb1c3b348e765544a32836a7f35d9e',
  'm2b-verified': '4814721a135a618fd0ff2e1e2066804fd9c5f3fc',
  'm2c-verified': 'b5f3fd73618dd7c5d27e1aee6d29f6cd6d02597c',
  'm2d-verified': 'ca21679b778e5d7c023dc20e9fc489c93efd31b9',
  'r03-verified': 'df56bec5a9f49ccd086b772e6ed2e4e7fff35577',
  'm2e-verified': 'cd5ba1a3816d53c452b88ef05b960cc1f9656fdb',
  'm2f-verified': '90210fbeebe683865931c1b26960edf82fb1b00c',
  'm2g-verified': '6a4a8da890d3a818154bc6830bd54cfe97249bd4',
});

export function sha256FileHex(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

export function validateSha256File(filePath, expectedHex) {
  if (!existsSync(filePath)) {
    throw new Error(`Checksum check failed: file not found "${filePath}"`);
  }
  const actual = sha256FileHex(filePath).toLowerCase();
  const normalizedExpected = String(expectedHex || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalizedExpected)) {
    throw new Error(`Invalid expected SHA-256 hex for "${filePath}"`);
  }
  if (actual !== normalizedExpected) {
    throw new Error(`Checksum mismatch for "${filePath}": expected ${normalizedExpected}, got ${actual}`);
  }
  return actual;
}

export function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  renameSync(tmp, filePath);
}

export function assertSafeM2EvidenceDir(targetDir, repoRoot) {
  const resolvedRoot = path.resolve(repoRoot);
  const resolvedTarget = path.resolve(targetDir);
  const rel = path.relative(resolvedRoot, resolvedTarget).replaceAll('\\', '/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Unsafe M2 evidence directory escapes repo root: "${targetDir}"`);
  }
  if (rel.startsWith('docs/milestones/') || rel.startsWith('engineering/')) {
    throw new Error(`Refusing M2 runtime evidence write into historical directory: "${rel}"`);
  }
  const match = /^docs\/evidence\/verification-runs\/M2\/([A-Za-z0-9._-]+)$/.exec(rel);
  if (!match) {
    throw new Error(`M2 evidence directory must match docs/evidence/verification-runs/M2/<run-id> (got "${rel}")`);
  }
  return resolvedTarget;
}

export function createExclusiveRunDir(baseDir, runId, repoRoot) {
  const candidate = path.join(baseDir, runId);
  assertSafeM2EvidenceDir(candidate, repoRoot);
  if (existsSync(candidate)) {
    throw new Error(`Run directory collision: "${candidate}" already exists; refusing overwrite`);
  }
  mkdirSync(baseDir, { recursive: true });
  mkdirSync(candidate, { recursive: false });
  return candidate;
}

export function assertSafeArtifactPath(artifactPath, allowedRoot) {
  if (!artifactPath || typeof artifactPath !== 'string' || artifactPath.includes('\0')) {
    throw new Error('Unsafe artifact path: empty or NUL byte');
  }
  const rootAbs = realpathSync(path.resolve(allowedRoot));
  const candidate = path.isAbsolute(artifactPath) ? path.resolve(artifactPath) : path.resolve(rootAbs, artifactPath);
  const rel = path.relative(rootAbs, candidate).replaceAll('\\', '/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Unsafe artifact path escapes allowed root: "${artifactPath}"`);
  }
  if (existsSync(candidate)) {
    const stat = lstatSync(candidate);
    if (stat.isSymbolicLink()) {
      throw new Error(`Unsafe artifact symlink rejected: "${artifactPath}"`);
    }
    const realCandidate = realpathSync(candidate);
    const realRel = path.relative(rootAbs, realCandidate).replaceAll('\\', '/');
    if (!realRel || realRel.startsWith('..') || path.isAbsolute(realRel)) {
      throw new Error(`Unsafe artifact realpath escape rejected: "${artifactPath}"`);
    }
  }
  return candidate;
}

const SENSITIVE_PATTERNS = [
  { name: 'db_credentials_url', regex: /postgres(?:ql)?:\/\/[^:\s/]+:(?!\[REDACTED\b)[^@\s]+@[^\s"']+/gi },
  { name: 'ownership_secret_var', regex: /DINEFLOW_VERIFY_OWNERSHIP_SECRET\s*[:=]\s*["']?(?!\[REDACTED\b)[A-Za-z0-9_-]{8,}/gi },
  { name: 'staff_cookie', regex: /df_staff_session=(?!\[REDACTED\b)[^\s;"']+/gi },
  { name: 'guest_cookie', regex: /df_guest_session=(?!\[REDACTED\b)[^\s;"']+/gi },
  { name: 'csrf_cookie', regex: /df_(?:guest_)?csrf=(?!\[REDACTED\b)[^\s;"']+/gi },
  { name: 'bearer_token', regex: /Authorization:\s*Bearer\s+(?!\[REDACTED\b)[A-Za-z0-9._-]+/gi },
  { name: 'demo_password_literal', regex: /DineFlowDemo!2026/g },
  { name: 'test_db_password_literal', regex: /dineflow_local_test/g },
];

export function redactSensitiveText(input) {
  let out = String(input ?? '');
  out = out.replace(/(postgres(?:ql)?:\/\/[^:\s/]+):[^@\s]+@/gi, '$1:[REDACTED]@');
  out = out.replace(/(DINEFLOW_VERIFY_OWNERSHIP_SECRET\s*[:=]\s*["']?)[A-Za-z0-9_-]+/gi, '$1[REDACTED]');
  out = out.replace(/(df_(?:staff|guest)_session=)[^\s;"']+/gi, '$1[REDACTED]');
  out = out.replace(/(df_(?:guest_)?csrf=)[^\s;"']+/gi, '$1[REDACTED]');
  out = out.replace(/(Authorization:\s*Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  out = out.replace(/DineFlowDemo!2026/g, '[REDACTED_DEMO_PASS]');
  out = out.replace(/dineflow_local_test/g, '[REDACTED_TEST_DB_PASS]');
  return out;
}

export function detectSensitiveLeaks(text) {
  const raw = String(text ?? '');
  const hits = [];
  for (const { name, regex } of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(raw)) {
      hits.push(name);
    }
  }
  return hits;
}

export function assertNoSensitiveLeaks(text, label = 'artifact') {
  const hits = detectSensitiveLeaks(text);
  if (hits.length > 0) {
    throw new Error(`Sensitive data leak detected in ${label}: ${hits.join(', ')}`);
  }
}

export function verifyGitTags(repoRoot, expectedTags = EXPECTED_VERIFIED_TAGS) {
  const tagDetails = {};
  const mismatches = [];
  for (const [name, expectedCommit] of Object.entries(expectedTags)) {
    let type = '';
    let objectSha = '';
    let peeledCommit = '';
    try {
      type = execFileSync('git', ['cat-file', '-t', name], { cwd: repoRoot, encoding: 'utf8' }).trim();
      objectSha = execFileSync('git', ['rev-parse', name], { cwd: repoRoot, encoding: 'utf8' }).trim();
      peeledCommit = execFileSync('git', ['rev-parse', `${name}^{commit}`], { cwd: repoRoot, encoding: 'utf8' }).trim();
    } catch {
      mismatches.push(`${name}:MISSING`);
      continue;
    }
    if (type !== 'tag' || peeledCommit !== expectedCommit) {
      mismatches.push(`${name}:expected(${expectedCommit}),got(${peeledCommit},type=${type})`);
    }
    tagDetails[name] = { type, object: objectSha, commit: peeledCommit, expectedCommit };
  }
  if (mismatches.length > 0) {
    throw new Error(`Verified Git tag integrity check failed: ${mismatches.join('; ')}`);
  }
  return tagDetails;
}

export function captureGitProvenance(repoRoot, expectedTags = EXPECTED_VERIFIED_TAGS) {
  const git = (args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
  const headSha = git(['rev-parse', 'HEAD']);
  const branch = git(['branch', '--show-current']);
  const statusShort = git(['status', '--porcelain']).split(/\r?\n/).filter(Boolean);
  const diffTracked = git(['diff', '--name-only']).split(/\r?\n/).filter(Boolean);
  const diffCached = git(['diff', '--cached', '--name-only']).split(/\r?\n/).filter(Boolean);
  const tags = verifyGitTags(repoRoot, expectedTags);

  return {
    capturedAt: new Date().toISOString(),
    headSha,
    branch,
    isDirtyTracked: diffTracked.length > 0 || diffCached.length > 0,
    dirtyTrackedFiles: [...new Set([...diffTracked, ...diffCached])],
    untrackedFiles: statusShort.filter((line) => line.startsWith('?? ')).map((l) => l.slice(3)),
    lockfileSha256: existsSync(path.join(repoRoot, 'pnpm-lock.yaml'))
      ? sha256FileHex(path.join(repoRoot, 'pnpm-lock.yaml'))
      : null,
    prismaSchemaSha256: existsSync(path.join(repoRoot, 'apps/api/prisma/schema.prisma'))
      ? sha256FileHex(path.join(repoRoot, 'apps/api/prisma/schema.prisma'))
      : null,
    tags,
  };
}

export function validateEvidenceReuse({
  label,
  manifestPath,
  expectedSourceSha,
  currentHeadSha,
  changedSinceExpected = [],
  impactGlobs = [],
  dirtyTrackedFiles = [],
  requiredStatus = 'PASS',
}) {
  if (!existsSync(manifestPath)) {
    return { valid: false, reason: `${label}: manifest missing (${manifestPath})` };
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    return { valid: false, reason: `${label}: malformed manifest JSON` };
  }
  const actualStatus = manifest.finalStatus ?? manifest.status;
  if (actualStatus !== requiredStatus) {
    return { valid: false, reason: `${label}: manifest status "${actualStatus}" !== "${requiredStatus}"` };
  }
  if (manifest.cleanup && manifest.cleanup.ok !== true) {
    return { valid: false, reason: `${label}: manifest cleanup.ok !== true` };
  }
  if (expectedSourceSha && manifest.gitSha && manifest.gitSha !== expectedSourceSha) {
    return { valid: false, reason: `${label}: sourceSha mismatch (${manifest.gitSha} !== ${expectedSourceSha})` };
  }
  if (expectedSourceSha && manifest.sourceSha && manifest.sourceSha !== expectedSourceSha) {
    return { valid: false, reason: `${label}: sourceSha mismatch (${manifest.sourceSha} !== ${expectedSourceSha})` };
  }
  const touched = [...new Set([...changedSinceExpected, ...dirtyTrackedFiles])];
  const overlapping = touched.filter((f) => impactGlobs.some((g) => f.replaceAll('\\', '/').startsWith(g)));
  if (overlapping.length > 0) {
    return {
      valid: false,
      reason: `${label}: affected source changed (${overlapping.slice(0, 3).join(', ')}) against current HEAD ${currentHeadSha}`,
    };
  }
  return { valid: true, manifest, runId: manifest.runId ?? path.basename(path.dirname(manifestPath)) };
}
