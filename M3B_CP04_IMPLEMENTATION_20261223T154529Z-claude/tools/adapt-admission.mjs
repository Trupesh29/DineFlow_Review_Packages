// node adapt-admission.mjs <repo> <workspace>  Writes copies of the older browser specs with only the admission steps replaced by
// the approved G06 ones (press Start Ordering; staff accept the order instead of verifying the phone). The repository is only read.
// Every substitution is counted and written to evidence/g06-supersession as the exact proposal for CP05.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [repo, ws] = process.argv.slice(2); const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../evidence/g06-supersession'); mkdirSync(out, { recursive: true });
const HELPER = `\n/** G06: the first order of a phone comes after pressing Start Ordering; later ones do not ask again. */\n%EXPORT%async function startOrderingIfAsked(guest: Page) {\n  const start = guest.getByRole('dialog').getByRole('button', { name: 'Start Ordering' });\n  await expect(start.or(guest.getByRole('button', { name: /Submit order/ })).first()).toBeVisible({ timeout: 10_000 });\n  if (await start.count()) await start.click();\n}\n`;
const files = { 'm2c-ordering.spec.ts': 1, 'm2c-ramanam-acceptance.spec.ts': 1, 'm2d-operations.spec.ts': 1, 'm2e-billing-settlement.spec.ts': 1, 'm2f-exceptions-recovery-closure.spec.ts': 1, 'm2g/actors/actor-harness.ts': 1, 'm2g/scenarios/scenarios.ts': 0 };
const report = [];
for (const [f, helper] of Object.entries(files)) {
  const rows = []; const src = readFileSync(`${repo}/tests/e2e/${f}`, 'utf8').replaceAll('\r\n', '\n').split('\n'); const res = [];
  src.forEach((line, i) => {
    let now = [line]; const ind = /^\s*/.exec(line)[0]; let m;
    if ((m = /^\s*await (\w+)\.getByRole\('button', \{ name: \/Submit order.*\.click\(\);$/.exec(line))) now = [`${ind}await startOrderingIfAsked(${m[1]});`, line];
    else if ((m = /^\s*await expect\((\w+)\.getByText\(\/Awaiting waiter verification\/i\)\)\.toBeVisible\((.*)\);$/.exec(line))) now = [`${ind}await expect(${m[1]}.getByText('PENDING').first()).toBeVisible(${m[2]});`, `${ind}await expect(${m[1]}.getByText(/Verified table access active/i).first()).toBeVisible(${m[2]});`];
    else if (/DF-\[A-Z0-9\]\{4\}/.test(line) || /refMatch|refCode = /.test(line)) now = [];
    else if (/getByText\(refCode\)/.test(line)) now = [`${ind}await expect(waiterPage.getByText(/Match the reference/)).toHaveCount(0);`];
    else if (/name: 'Verify & accept'/.test(line)) now = [line.replaceAll("'Verify & accept'", "'Accept order'")];
    if (now.join('\n') !== line) rows.push({ line: i + 1, old: line.trim(), new: now.map((x) => x.trim()) }); res.push(...now); });
  let text = res.join('\n'); if (helper) { if (!/import .*\bPage\b.*playwright/.test(text)) text = text.replace(/import \{([^}]*)\} from '@playwright\/test';/, (_, x) => `import {${x.trimEnd().replace(/,$/, '')}, type Page } from '@playwright/test';`); const imports = [...text.matchAll(/^import [^;]*;$/gms)].at(-1); const at = imports.index + imports[0].length; text = text.slice(0, at) + '\n' + HELPER.replace('%EXPORT%', '') + text.slice(at); }
  // Harness only: the database is this run's own container instead of the gate's shared test server.
  const infra = text; if (!f.startsWith('m2g')) text = text.replaceAll("'dineflow-postgres-test'", 'process.env.M3B_DB_CONTAINER!').replaceAll("'dineflow_test'", "'dineflow'").replace(/new URL\(process\.env\.DATABASE_URL \?\? '[^']*'\)\.pathname\.slice\(1\)/, 'process.env.VERIFY_DB_NAME!').replace('/^dineflow_verify_m2cr_[a-z0-9_]+$/', '/^dineflow_verify_m3b_[a-z0-9_]+$/');
  if (/DF-\[A-Z0-9\]/.test(text) || /Awaiting waiter|Verify & accept'/.test(text)) throw new Error(`left over in ${f}`);
  writeFileSync(`${ws}/tests/e2e/${f}`, text); report.push({ file: `tests/e2e/${f}`, substitutions: rows, redirectedToOwnedDatabase: infra !== text }); console.log(f, rows.length); }
writeFileSync(`${out}/browser-specs.json`, JSON.stringify({ rule: 'only admission steps change; every price, status, receipt, privacy and closure assertion is untouched', files: report }, null, 1));
