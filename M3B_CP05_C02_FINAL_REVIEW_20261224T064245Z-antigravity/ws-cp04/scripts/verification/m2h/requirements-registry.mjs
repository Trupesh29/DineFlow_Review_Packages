import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const ALLOWED_DOMAINS = Object.freeze([
  'config',
  'identity_rbac',
  'sessions_privacy',
  'ordering',
  'kitchen',
  'waiter_service',
  'finance',
  'exceptions',
  'realtime_concurrency',
  'product_experience',
  'infrastructure_persistence',
  'verification_integrity',
]);

export const ALLOWED_DISPOSITIONS = Object.freeze([
  'VERIFIED_FRESH',
  'VERIFIED_MIXED',
  'VERIFIED_REUSED',
  'PARTIAL',
  'FAILED',
  'DEFERRED_APPROVED',
  'MANUAL_PENDING',
  'NOT_VERIFIED',
  'NOT_APPLICABLE',
]);

const RISK_LEVELS = new Set(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
const VERIFIED_DISPOSITIONS = new Set(['VERIFIED_FRESH', 'VERIFIED_MIXED', 'VERIFIED_REUSED']);
const STAGE_STATUSES = new Set(['PASS', 'FAIL', 'REUSED_VALID', 'REUSED_INVALID', 'NOT_RUN', 'SKIPPED', 'INCOMPLETE', 'RUNNING']);

export function loadAndValidateRegistry(registryPath, repoRoot) {
  if (!existsSync(registryPath)) {
    throw new Error(`Requirements registry not found: ${registryPath}`);
  }
  const raw = readFileSync(registryPath, 'utf8');
  const registry = JSON.parse(raw);

  if (registry.schemaVersion !== 1 || !Array.isArray(registry.requirements) || registry.requirements.length === 0) {
    throw new Error('Invalid requirements registry schema');
  }
  if (!Array.isArray(registry.domains) || registry.domains.length !== ALLOWED_DOMAINS.length) {
    throw new Error(`Registry must declare all ${ALLOWED_DOMAINS.length} domains`);
  }
  for (const d of ALLOWED_DOMAINS) {
    if (!registry.domains.includes(d)) {
      throw new Error(`Missing required domain in registry: ${d}`);
    }
  }

  const seenIds = new Set();
  const domainCoverage = new Set();
  for (const req of registry.requirements) {
    if (!req.id || seenIds.has(req.id)) {
      throw new Error(`Duplicate or missing requirement ID: ${req.id}`);
    }
    seenIds.add(req.id);
    if (!ALLOWED_DOMAINS.includes(req.domain)) {
      throw new Error(`Requirement ${req.id} has invalid domain "${req.domain}"`);
    }
    domainCoverage.add(req.domain);
    if (!RISK_LEVELS.has(req.risk)) {
      throw new Error(`Requirement ${req.id} has invalid risk "${req.risk}"`);
    }
    if (typeof req.mandatory !== 'boolean') {
      throw new Error(`Requirement ${req.id} missing boolean mandatory flag`);
    }
    if (!req.origin?.path || !req.origin?.section) {
      throw new Error(`Requirement ${req.id} missing origin path/section`);
    }
    const originAbs = path.resolve(repoRoot, req.origin.path);
    if (!existsSync(originAbs)) {
      throw new Error(`Requirement ${req.id} references non-existent origin file: ${req.origin.path}`);
    }
    if (/^(G0[345]-REQ-\d+|M2-REQ-\d+)$/.test(req.id)) {
      const originText = readFileSync(originAbs, 'utf8');
      if (!originText.includes(req.id)) {
        throw new Error(`Origin file ${req.origin.path} does not contain declared ID ${req.id}`);
      }
    }
    if (!Array.isArray(req.implementationPaths) || req.implementationPaths.length === 0) {
      throw new Error(`Requirement ${req.id} missing implementationPaths`);
    }
    if (!Array.isArray(req.exactTestIds) || req.exactTestIds.length === 0) {
      throw new Error(`Requirement ${req.id} missing exactTestIds`);
    }
    if (req.defaultDisposition && !ALLOWED_DISPOSITIONS.includes(req.defaultDisposition)) {
      throw new Error(`Requirement ${req.id} has invalid defaultDisposition "${req.defaultDisposition}"`);
    }
    if (req.mandatory && req.verificationMethod === 'DEFERRED') {
      throw new Error(`Mandatory requirement ${req.id} cannot be DEFERRED`);
    }
    if (!Array.isArray(req.stageBindings) || req.stageBindings.some((id) => typeof id !== 'string' || !id)) {
      throw new Error(`Requirement ${req.id} has malformed stageBindings`);
    }
    if (new Set(req.stageBindings).size !== req.stageBindings.length) {
      throw new Error(`Requirement ${req.id} has duplicate stageBindings`);
    }
  }

  for (const d of ALLOWED_DOMAINS) {
    if (!domainCoverage.has(d)) {
      throw new Error(`Domain "${d}" has zero requirements mapped in registry`);
    }
  }

  return registry;
}

export function selectTargetedRequirements({ reqIds = [], domains = [], registry }) {
  const byId = new Map(registry.requirements.map((r) => [r.id, r]));
  for (const id of reqIds) {
    if (!byId.has(id)) {
      throw new Error(`Unknown requirement selector: "${id}"`);
    }
  }
  for (const d of domains) {
    if (!ALLOWED_DOMAINS.includes(d)) {
      throw new Error(`Unknown domain selector: "${d}". Allowed: ${ALLOWED_DOMAINS.join(', ')}`);
    }
  }
  const selected = registry.requirements.filter((r) => reqIds.includes(r.id) || domains.includes(r.domain));
  if (selected.length === 0) {
    throw new Error('Targeted selection matched zero requirements');
  }
  return selected;
}

export function evaluateCoverageMatrix({
  registry,
  stageResults,
  selectedRequirementIds = null,
  requiredStageIds = [],
  profile = 'acceptance',
}) {
  if (!Array.isArray(stageResults)) throw new Error('Coverage stageResults must be an array');
  const stageMap = new Map();
  const malformedGaps = [];
  for (const stage of stageResults) {
    if (!stage || typeof stage.id !== 'string' || !stage.id) {
      malformedGaps.push({ kind: 'MALFORMED_STAGE_EVIDENCE', reason: 'Missing stage ID' });
      continue;
    }
    if (stageMap.has(stage.id)) {
      stageMap.set(stage.id, { id: stage.id, status: 'MALFORMED' });
      malformedGaps.push({ kind: 'MALFORMED_STAGE_EVIDENCE', stageId: stage.id, reason: 'Duplicate stage ID' });
      continue;
    }
    const malformed = !STAGE_STATUSES.has(stage.status)
      || (stage.status === 'PASS' && stage.exitCode !== undefined && stage.exitCode !== 0)
      || (stage.status === 'REUSED_VALID' && !/^[a-f0-9]{40}$/i.test(stage.sourceSha ?? ''));
    if (malformed) {
      stageMap.set(stage.id, { id: stage.id, status: 'MALFORMED' });
      malformedGaps.push({ kind: 'MALFORMED_STAGE_EVIDENCE', stageId: stage.id, reason: 'Invalid status, exit code or reuse provenance' });
    } else {
      stageMap.set(stage.id, stage);
    }
  }
  const rows = [];
  const blockingGaps = [];

  for (const req of registry.requirements) {
    if (selectedRequirementIds && !selectedRequirementIds.has(req.id)) {
      rows.push({
        id: req.id,
        domain: req.domain,
        title: req.title,
        mandatory: req.mandatory,
        risk: req.risk,
        disposition: 'NOT_APPLICABLE',
        reason: 'Excluded from scoped targeted selection',
      });
      continue;
    }

    if (req.verificationMethod === 'DEFERRED') {
      rows.push({
        id: req.id,
        domain: req.domain,
        title: req.title,
        mandatory: req.mandatory,
        risk: req.risk,
        disposition: 'DEFERRED_APPROVED',
        limitations: req.limitations ?? 'Approved milestone deferral',
      });
      continue;
    }

    if (req.verificationMethod === 'MANUAL') {
      rows.push({
        id: req.id,
        domain: req.domain,
        title: req.title,
        mandatory: req.mandatory,
        risk: req.risk,
        disposition: 'MANUAL_PENDING',
        limitations: req.limitations ?? 'Manual presentation prerequisite',
      });
      continue;
    }

    const bindings = req.stageBindings ?? [];
    if (bindings.length === 0) {
      const disp = 'NOT_VERIFIED';
      if (req.mandatory) blockingGaps.push({ id: req.id, disposition: disp, reason: 'No stage bindings configured' });
      rows.push({ id: req.id, domain: req.domain, title: req.title, mandatory: req.mandatory, risk: req.risk, disposition: disp });
      continue;
    }

    const boundStatuses = bindings.map((stageId) => ({ stageId, result: stageMap.get(stageId) }));
    const anyFailed = boundStatuses.some((b) => b.result?.status === 'FAIL' || b.result?.status === 'MALFORMED');
    const anyReusedInvalid = boundStatuses.some((b) => b.result?.status === 'REUSED_INVALID');
    const allFreshPass = boundStatuses.every((b) => b.result?.status === 'PASS');
    const allCoveredPassOrReused = boundStatuses.every(
      (b) => b.result?.status === 'PASS' || b.result?.status === 'REUSED_VALID',
    );
    const anyExecuted = boundStatuses.some((b) => b.result && b.result.status !== 'NOT_RUN' && b.result.status !== 'SKIPPED');

    let disposition;
    if (anyFailed || anyReusedInvalid) {
      disposition = 'FAILED';
    } else if (allFreshPass) {
      disposition = 'VERIFIED_FRESH';
    } else if (allCoveredPassOrReused) {
      disposition = boundStatuses.some((b) => b.result?.status === 'PASS') ? 'VERIFIED_MIXED' : 'VERIFIED_REUSED';
    } else if (anyExecuted) {
      disposition = 'PARTIAL';
    } else {
      disposition = 'NOT_VERIFIED';
    }

    if (req.mandatory && !VERIFIED_DISPOSITIONS.has(disposition)) {
      blockingGaps.push({
        id: req.id,
        disposition,
        stages: boundStatuses.map((b) => `${b.stageId}:${b.result?.status ?? 'MISSING'}`),
      });
    }

    rows.push({
      id: req.id,
      domain: req.domain,
      title: req.title,
      mandatory: req.mandatory,
      risk: req.risk,
      disposition,
      stageRefs: boundStatuses.map((b) => ({ stageId: b.stageId, status: b.result?.status ?? 'NOT_RUN', runId: b.result?.childRunId ?? null })),
    });
  }

  const summary = {};
  for (const disp of ALLOWED_DISPOSITIONS) {
    summary[disp] = rows.filter((r) => r.disposition === disp).length;
  }

  const stageGates = requiredStageIds.map((id) => {
    const stage = stageMap.get(id);
    const status = stage?.status ?? 'MISSING';
    return { stageId: id, status, passed: status === 'PASS' || status === 'REUSED_VALID' };
  });
  for (const gate of stageGates) {
    if (!gate.passed) blockingGaps.push({ kind: 'MANDATORY_STAGE', stageId: gate.stageId, status: gate.status });
  }
  blockingGaps.push(...malformedGaps);
  const allMandatoryRequirementsVerified = rows.filter((r) => r.mandatory).every((r) => VERIFIED_DISPOSITIONS.has(r.disposition));
  const policyProfile = profile === 'acceptance' || profile === 'full';
  const acceptanceEligible = policyProfile && allMandatoryRequirementsVerified && blockingGaps.length === 0;

  return {
    schemaVersion: 1,
    profile,
    totalRequirements: rows.length,
    summary,
    allMandatoryRequirementsVerified,
    stageGates,
    acceptanceEligible,
    mandatoryBlockingGapsCount: blockingGaps.length,
    blockingGaps,
    rows,
  };
}
