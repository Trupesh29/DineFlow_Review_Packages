import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const read = (dir, name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
const unique = (items) => new Set(items).size === items.length;
const required = (condition, message) => { if (!condition) throw new Error(`M2G report contract: ${message}`); };
const runIdOf = (dir) => path.basename(dir);
const checkCommon = (report, dir) => {
  required(report.schemaVersion === 1 && /^[a-f0-9]{40}$/.test(report.sourceSha) && report.runId === runIdOf(dir) && Number.isFinite(Date.parse(report.observedAt)), 'invalid report identity/timestamp');
};

export function validateMasterReports(dir) {
  const scenarios = read(dir, 'scenario-results.json');
  const finance = read(dir, 'financial-ledger.json');
  const matrix = read(dir, 'invariant-matrix.json');
  for (const report of [scenarios, finance, matrix]) checkCommon(report, dir);
  const cps = scenarios.checkpoints;
  required(scenarios.status === 'PASS' && scenarios.runType === 'CONCURRENT_MASTER_SIMULATION' && Array.isArray(cps) && cps.length === 9, 'master checkpoint coverage');
  required(unique(cps.map((cp) => cp.id)) && cps.every((cp, i) => cp.id === `CP0${i+1}` && cp.status === 'PASS' && cp.durationMs >= 0), 'master checkpoint identity/status');
  required(finance.status === 'PASS' && finance.perSessionChecks?.length === 10 && finance.masterTotals?.discrepancyMinor === '0', 'financial ledger coverage');
  required(unique(finance.perSessionChecks.map((row) => row.expected?.key)) && finance.perSessionChecks.every((row) => row.expected && (row.observed || row.expected.key === 'T8')), 'financial observed session coverage');
  required(finance.masterTotals.actual?.payableMinor === finance.masterTotals.expected?.payableMinor && finance.masterTotals.actual?.effectivePaidMinor === finance.masterTotals.expected?.payableMinor, 'financial expected/actual mismatch');
  required(matrix.status === 'PASS' && Object.keys(matrix.invariants ?? {}).length === 10, 'invariant coverage');
  for (let i=1;i<=10;i++) {
    const id=`INV-${String(i).padStart(2,'0')}`;
    const row=matrix.invariants[id];
    required(row && Array.isArray(row.checkpointRefs) && row.checkpointRefs.length > 0 && row.checkpointRefs.every((ref) => cps.some((cp) => cp.id === ref)), `${id} reference`);
    required(id === 'INV-09'
      ? (row.status === 'NOT_RUN' && row.cleanup === 'PENDING_RUNNER') || (row.status === 'PASS' && row.cleanup === 'OBSERVED_PASS')
      : row.status === 'PASS', `${id} premature or incomplete status`);
  }
  required(['pageErrors','consoleErrors','http5xx'].every((key) => Array.isArray(matrix.diagnostics?.[key]) && matrix.diagnostics[key].length === 0) && Array.isArray(matrix.diagnostics?.expectedConsoleErrors), 'browser diagnostics');
  return { scenarios, finance, matrix };
}

export function finalizeMasterCleanup(dir, cleanup) {
  const { matrix } = validateMasterReports(dir);
  required(cleanup?.ok === true, 'owned cleanup failed');
  matrix.invariants['INV-09'] = { ...matrix.invariants['INV-09'], status: 'PASS', cleanup: 'OBSERVED_PASS', observedAt: new Date().toISOString() };
  const target=path.join(dir,'invariant-matrix.json');
  const temporary=`${target}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(matrix,null,2), {encoding:'utf8',flag:'wx'});
  renameSync(temporary,target);
  return matrix;
}

export function validateResponsiveReport(dir) {
  const report=read(dir,'responsive-qa-results.json');
  checkCommon(report,dir);
  required(report.status === 'PASS' && report.expectedChecks === 24 && report.totalChecks === 24 && report.results?.length === 24, 'responsive count/status');
  const pairs=report.results.map((row)=>`${row.role}:${row.viewport}`);
  required(unique(pairs) && report.results.every((row)=>row.status === 'PASS'), 'responsive pairs/status');
  required(['pageErrors','consoleErrors','http5xx'].every((key)=>Array.isArray(report.diagnostics?.[key])&&report.diagnostics[key].length===0) && Array.isArray(report.diagnostics?.expectedConsoleErrors), 'responsive browser diagnostics');
  return report;
}

export function validateScenarioReport(dir, scenarioId) {
  const report=read(dir,`scenario-${scenarioId}.json`);
  required(report.id===scenarioId && report.status==='PASS' && Number.isFinite(report.durationMs), 'isolated scenario identity/status');
  required(Array.isArray(report.positiveControls) && report.positiveControls.length>0 && Array.isArray(report.negativeControls) && report.negativeControls.length>0, 'isolated scenario controls');
  if (scenarioId === 'T4' || scenarioId === 'T6') {
    const prefix=scenarioId.toLowerCase();
    required(['a','b'].every((suffix)=>report.expectedFinancial?.[`${prefix}${suffix}`]?.key===`${scenarioId}-${suffix.toUpperCase()}` && report.observedFinancial?.[`${prefix}${suffix}`]), 'turnover scenario financial observations');
  } else {
    required(report.expectedFinancial?.key===scenarioId && (report.observedFinancial || scenarioId==='T8'), 'isolated scenario financial observation');
  }
  return report;
}
