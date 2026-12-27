import { readFileSync } from 'node:fs';
import path from 'node:path';
import { computeExpectedMasterTotals, M2G_FROZEN_PLAN } from '../../../tests/e2e/m2g/fixtures/ramanam-plan.mjs';
import { validateMasterReports } from '../m2g/report-contract.mjs';

export function verifyIndependentFinancialLedger(masterEvidenceDir) {
  const { scenarios, finance, matrix } = validateMasterReports(masterEvidenceDir);
  const expectedTotals = computeExpectedMasterTotals();
  const actual = finance.masterTotals?.actual;

  const mismatches = [];
  if (!actual) {
    mismatches.push('Missing masterTotals.actual in financial-ledger.json');
  } else {
    for (const key of ['grossMinor', 'adjustmentMinor', 'adjustedSubtotalMinor', 'cgstMinor', 'sgstMinor', 'payableMinor']) {
      if (String(actual[key]) !== String(expectedTotals[key])) {
        mismatches.push(`Ledger ${key} mismatch: expected=${expectedTotals[key]} actual=${actual[key]}`);
      }
    }
    if (String(actual.effectivePaidMinor) !== String(expectedTotals.payableMinor)) {
      mismatches.push(`Ledger effectivePaidMinor mismatch: expected=${expectedTotals.payableMinor} actual=${actual.effectivePaidMinor}`);
    }
    const actualReceipts = actual.effectiveReceipts ?? actual.effectiveReceiptCount;
    if (Number(actualReceipts) !== expectedTotals.effectiveReceipts) {
      mismatches.push(`Receipt count mismatch: expected=${expectedTotals.effectiveReceipts} actual=${actualReceipts}`);
    }
    if (Number(actual.effectivePayments) !== expectedTotals.effectiveReceipts) {
      mismatches.push(`Effective payment count mismatch: expected=${expectedTotals.effectiveReceipts} actual=${actual.effectivePayments}`);
    }
    if (Number(actual.unresolvedOperationalExceptions) !== 0 || Number(actual.unresolvedRequests) !== 0) {
      mismatches.push(
        `Unresolved operational exceptions/requests non-zero: ex=${actual.unresolvedOperationalExceptions} req=${actual.unresolvedRequests}`,
      );
    }
    if (String(finance.masterTotals?.discrepancyMinor) !== '0') {
      mismatches.push(`Discrepancy minor non-zero: ${finance.masterTotals?.discrepancyMinor}`);
    }
  }

  for (const planRow of M2G_FROZEN_PLAN) {
    const row = finance.perSessionChecks?.find((r) => r.expected?.key === planRow.key);
    if (!row) {
      mismatches.push(`Missing per-session entry for ${planRow.key}`);
      continue;
    }
    if (String(row.expected?.payableMinor) !== String(planRow.payableMinor)) {
      mismatches.push(`${planRow.key} expected.payableMinor changed: ${row.expected?.payableMinor} !== ${planRow.payableMinor}`);
    }
    if (planRow.key !== 'T8' && row.observed) {
      const obsTotal = String(row.observed.total_minor ?? row.observed.totalMinor ?? '');
      if (obsTotal && obsTotal !== String(planRow.payableMinor)) {
        mismatches.push(`${planRow.key} observed total mismatch: ${obsTotal} !== ${planRow.payableMinor}`);
      }
    }
  }

  if (mismatches.length > 0) {
    throw new Error(`Independent financial reconciliation failed: ${mismatches.join('; ')}`);
  }

  return {
    passed: true,
    verifiedAt: new Date().toISOString(),
    sourceEvidenceDir: path.basename(masterEvidenceDir),
    expectedTotals,
    observedSummary: {
      grossMinor: actual.grossMinor,
      adjustmentMinor: actual.adjustmentMinor,
      adjustedSubtotalMinor: actual.adjustedSubtotalMinor,
      cgstMinor: actual.cgstMinor,
      sgstMinor: actual.sgstMinor,
      payableMinor: actual.payableMinor,
      effectivePaidMinor: actual.effectivePaidMinor,
      effectiveReceipts: actual.effectiveReceipts ?? actual.effectiveReceiptCount,
      effectivePayments: actual.effectivePayments,
      settledClosedSessions: actual.settledClosedSessions,
      unpaidClosedSessions: actual.unpaidClosedSessions,
      discrepancyMinor: finance.masterTotals.discrepancyMinor,
    },
    checkpointsVerified: scenarios.checkpoints.length,
    invariantsVerified: Object.keys(matrix.invariants).length,
  };
}
