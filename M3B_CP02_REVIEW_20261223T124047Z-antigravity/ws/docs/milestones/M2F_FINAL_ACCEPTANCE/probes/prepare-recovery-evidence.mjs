import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(here,'../../../..');
let spec=readFileSync(path.join(root,'tests/e2e/m2f-exceptions-recovery-closure.spec.ts'),'utf8').replace(/\r\n/g,'\n');
function replace(from,to) { if (!spec.includes(from)) throw new Error('Spec template changed: '+from); spec=spec.replace(from,to); }
const shot=(name) => `await managerPage.screenshot({ path: \`\${SHOT_DIR}/${name}.png\`, fullPage: true });`;
replace('test.setTimeout(240_000);','test.setTimeout(480_000);');
replace("    // 5. V01:", "    await kitchenPage.setViewportSize({ width: 320, height: 800 });\n    // 5. V01:");
replace("    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();",
  "    await kitchenPage.getByRole('button', { name: 'Mark ready' }).first().click();\n    await kitchenPage.setViewportSize({ width: 1440, height: 900 });");
replace("    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();",
  "    await managerPage.setViewportSize({ width: 390, height: 844 });\n    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();");
const finalized="    await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible({ timeout: 10_000 });";
replace(finalized, finalized + `
    ${shot('finalized-unpaid-390')}
    await managerPage.getByRole('button', { name: 'Reopen finalized bill' }).click();
    await managerPage.getByPlaceholder('e.g. Guest requested additional dishes or line adjustment').fill('Guest requested a review');
    await managerPage.getByRole('button', { name: 'Confirm reopen' }).click();
    await expect(managerPage.getByText(/Checkout reopened/i)).toBeVisible();
    ${shot('reopened-superseded-390')}
    await managerPage.getByRole('button', { name: 'Begin checkout' }).click();
    await managerPage.getByRole('button', { name: 'Finalize bill' }).click();
    await expect(managerPage.getByText(/Bill finalized/i)).toBeVisible();
    await managerPage.setViewportSize({ width: 1440, height: 900 });`);
const uncertain="    await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible({ timeout: 10_000 });";
replace(uncertain,uncertain+'\n    '+shot('payment-uncertain'));
const failed="    await expect(managerPage.getByText(/marked failed/i)).toBeVisible({ timeout: 10_000 });";
replace(failed,failed+'\n    '+shot('uncertainty-failed'));
const settleStart=`    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Verified', exact: true }).click();
    await managerPage.getByLabel(/I have verified full payment receipt/i).check();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Receipt .* issued/i)).toBeVisible({ timeout: 10_000 });`;
replace(settleStart,`    await managerPage.getByRole('button', { name: 'External UPI', exact: true }).click();
    await managerPage.getByRole('button', { name: 'Uncertain', exact: true }).click();
    await managerPage.getByRole('button', { name: /Record verified external payment/i }).click();
    await managerPage.getByRole('button', { name: /Confirm & issue receipt/i }).click();
    await expect(managerPage.getByText(/Payment outcome uncertain/i)).toBeVisible();
    await managerPage.getByRole('button', { name: 'Confirm payment succeeded' }).click();
    await expect(managerPage.getByText(/Uncertain payment confirmed/i)).toBeVisible();
    ${shot('uncertainty-confirmed')}
    await managerPage.getByRole('tab', { name: /Transactions/i }).click();
    await managerPage.getByRole('button', { name: 'Select Table T1 bill' }).click();
    await managerPage.getByRole('button', { name: 'Correct payment method' }).click();
    await managerPage.getByRole('button', { name: 'External Card', exact: true }).click();
    await managerPage.getByPlaceholder('Reason for payment method correction').fill('Recorded on card terminal');
    await managerPage.getByRole('button', { name: 'Save method correction' }).click();
    await expect(managerPage.getByText(/method.*corrected/i)).toBeVisible();
    ${shot('method-corrected')}`);
const reversed="    await expect(managerPage.getByText(/Settlement reversed/i)).toBeVisible({ timeout: 10_000 });";
replace(reversed,reversed+'\n    '+shot('reversed-receipt'));
replace("    await managerPage.setViewportSize({ width: 1440, height: 900 });", `    const revisionCounts = execFileSync('docker', ['exec','dineflow-postgres-test','psql','-U','dineflow_test','-d',VERIFY_DB,'-t','-A','-c',
      "SELECT count(*) FILTER (WHERE r.status='SUPERSEDED') || '|' || count(*) FILTER (WHERE r.status='CURRENT') FROM bill_revisions r JOIN bills b ON b.id=r.bill_id JOIN dining_sessions s ON s.id=b.session_id JOIN restaurant_tables t ON t.id=s.table_id WHERE t.table_number='T1'"], { encoding:'utf8' }).trim();
    expect(revisionCounts).toBe('1|1');
    await managerPage.setViewportSize({ width: 1440, height: 900 });`);
const noCharge="    await expect(waiterPage.getByText(/Table T2 session closed \\(NO_CHARGE\\)/i)).toBeVisible({ timeout: 10_000 });";
replace(noCharge,noCharge+"\n    await waiterPage.screenshot({ path: \`\${SHOT_DIR}/no-charge-departure.png\`, fullPage: true });");
const close="    await waiterPage.getByLabel('Confirm guests have departed the table').check();";
replace(close,"    await waiterPage.getByRole('button', { name: 'Refresh' }).click();\n    await expect(waiterPage.getByText('CLOSING', { exact: true }).first()).toBeVisible();\n"+close);
writeFileSync(path.join(here,'recovery-evidence.spec.ts'),spec);
writeFileSync(path.join(here,'recovery.config.ts'),"import { defineConfig } from '@playwright/test';\nexport default defineConfig({ testDir: '.', testMatch: 'recovery-evidence.spec.ts', workers: 1, timeout: 480000, use: { browserName: 'chromium' } });\n");
let runner=readFileSync(path.join(here,'run-browser-probe.mjs'),'utf8');
runner=runner.replace('playwright.config.ts','recovery.config.ts').replace("'browser-' + RUN_ID","'recovery-' + RUN_ID");
writeFileSync(path.join(here,'run-recovery-probe.mjs'),runner);
