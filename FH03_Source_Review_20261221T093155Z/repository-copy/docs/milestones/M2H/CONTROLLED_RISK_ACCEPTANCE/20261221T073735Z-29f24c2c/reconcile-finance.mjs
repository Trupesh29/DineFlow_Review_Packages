import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { M2G_FROZEN_PLAN } from '../../../../../tests/e2e/m2g/fixtures/ramanam-plan.mjs';

const ownDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(ownDir, '../../../../../');
const childRunId = process.argv[2];
if (!/^\d{8}T\d{6}Z-[a-f0-9]{8}$/.test(childRunId ?? '')) throw new Error('Expected a master child run ID');
const ledgerPath = path.join(root, 'docs/evidence/verification-runs/M2G_RAMANAM', childRunId, 'financial-ledger.json');
const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'));
const errors = [];
const rows = [];
const totals = { gross: 0n, adjustments: 0n, net: 0n, cgst: 0n, sgst: 0n, payable: 0n, paid: 0n, receipts: 0, payments: 0, tender: 0n, change: 0n };
const methods = {};
const mustEqual = (label, actual, expected) => {
  if (String(actual) !== String(expected)) errors.push(`${label}: actual=${actual} expected=${expected}`);
};
const halfUp = n => (n * 250n + 5000n) / 10000n;

for (const fixture of M2G_FROZEN_PLAN) {
  const recorded = ledger.perSessionChecks?.find(x => x.expected?.key === fixture.key);
  if (!recorded) { errors.push(`${fixture.key}: missing DB observation`); continue; }
  const gross = fixture.lines.reduce((sum, line) => sum + BigInt(line.quantity) * BigInt(line.unitPriceMinor), 0n);
  const adjustments = fixture.adjustments.reduce((sum, adjustment) => sum + BigInt(adjustment.amountMinor), 0n);
  const net = gross - adjustments;
  if (net < 0n) errors.push(`${fixture.key}: negative net`);
  const cgst = halfUp(net), sgst = halfUp(net), payable = net + cgst + sgst;
  const observed = recorded.observed;
  if (fixture.key === 'T8') {
    if (observed !== null) errors.push('T8: expected no DB session');
    rows.push({ key: fixture.key, noVisit: observed === null });
    continue;
  }
  if (!observed) { errors.push(`${fixture.key}: no DB row`); continue; }
  for (const [key, expected] of Object.entries({
    subtotal_minor: gross, adjustment_minor: adjustments, cgst_minor: cgst, sgst_minor: sgst,
    total_minor: payable, effective_paid_minor: payable,
  })) mustEqual(`${fixture.key}.${key}`, observed[key], expected);
  mustEqual(`${fixture.key}.session_status`, observed.session_status, 'CLOSED');
  mustEqual(`${fixture.key}.closure_outcome`, observed.closure_outcome, fixture.closureOutcome);
  mustEqual(`${fixture.key}.bill_status`, observed.bill_status, 'SETTLED');
  mustEqual(`${fixture.key}.current_revisions`, observed.current_revisions, 1);
  mustEqual(`${fixture.key}.effective_payments`, observed.effective_payments, 1);
  mustEqual(`${fixture.key}.effective_receipts`, observed.effective_receipts, 1);
  mustEqual(`${fixture.key}.effective_method`, observed.effective_method, fixture.paymentMethod);
  mustEqual(`${fixture.key}.unresolved_requests`, observed.unresolved_requests, 0);
  mustEqual(`${fixture.key}.unserved_tasks`, observed.unserved_tasks, 0);
  if (!observed.current_revision_id) errors.push(`${fixture.key}: missing current revision ID`);
  const tender = fixture.cashTenderMinor === null ? null : BigInt(fixture.cashTenderMinor);
  const change = tender === null ? null : tender - payable;
  mustEqual(`${fixture.key}.tender`, observed.effective_tender_minor, tender);
  mustEqual(`${fixture.key}.change`, observed.effective_change_minor, change);
  totals.gross += gross; totals.adjustments += adjustments; totals.net += net;
  totals.cgst += cgst; totals.sgst += sgst; totals.payable += payable;
  totals.paid += BigInt(observed.effective_paid_minor); totals.payments += observed.effective_payments;
  totals.receipts += observed.effective_receipts;
  if (tender !== null) { totals.tender += tender; totals.change += change; }
  const method = methods[fixture.paymentMethod] ?? { count: 0, amountMinor: 0n };
  method.count++; method.amountMinor += payable; methods[fixture.paymentMethod] = method;
  rows.push({ key: fixture.key, sessionId: observed.session_id, billId: observed.bill_id,
    grossMinor: String(gross), adjustmentMinor: String(adjustments), netMinor: String(net),
    cgstMinor: String(cgst), sgstMinor: String(sgst), payableMinor: String(payable),
    method: fixture.paymentMethod, tenderMinor: tender === null ? null : String(tender),
    changeMinor: change === null ? null : String(change), closureOutcome: observed.closure_outcome });
}

for (const [a, b] of [['T4-A', 'T4-B'], ['T6-A', 'T6-B']]) {
  const ra = rows.find(r => r.key === a), rb = rows.find(r => r.key === b);
  if (!ra?.sessionId || !rb?.sessionId || ra.sessionId === rb.sessionId) errors.push(`${a}/${b}: visit isolation failed`);
}
const actual = ledger.masterTotals?.actual ?? {};
for (const [key, expected] of Object.entries({
  grossMinor: totals.gross, adjustmentMinor: totals.adjustments, adjustedSubtotalMinor: totals.net,
  cgstMinor: totals.cgst, sgstMinor: totals.sgst, payableMinor: totals.payable,
  effectivePaidMinor: totals.paid, effectiveReceipts: totals.receipts, effectivePayments: totals.payments,
})) mustEqual(`master.${key}`, actual[key], expected);
mustEqual('master.unresolvedOperationalExceptions', actual.unresolvedOperationalExceptions, 0);
mustEqual('master.unresolvedRequests', actual.unresolvedRequests, 0);
mustEqual('master.settledClosedSessions', actual.settledClosedSessions, 8);
mustEqual('master.unpaidClosedSessions', actual.unpaidClosedSessions, 1);
mustEqual('master.unpaidDepartureRecords', actual.unpaidDepartureRecords, 1);
mustEqual('ledger.discrepancyMinor', ledger.masterTotals?.discrepancyMinor, 0);
const serialized = value => JSON.parse(JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? item.toString() : item));
const result = { checkedAt: new Date().toISOString(), childRunId, ledgerPath: path.relative(root, ledgerPath).replaceAll('\\','/'),
  sourceSha: ledger.sourceSha, passed: errors.length === 0, errors, rows,
  totals: serialized(totals), methods: serialized(methods), observationBasis: 'Fresh disposable PostgreSQL row summaries captured by M2G master before cleanup' };
writeFileSync(path.join(ownDir, 'independent-financial-check.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ passed: result.passed, errors, totals: result.totals, methods: result.methods }, null, 2));
if (!result.passed) process.exitCode = 1;
