import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
let source = readFileSync(path.join(root, 'scripts/verification/verify-m2f-ramanam.mjs'), 'utf8').replace(/\r\n/g, '\n');
function replace(from, to) {
  if (!source.includes(from)) throw new Error('Runner template changed: ' + from);
  source = source.replace(from, to);
}
replace("from './harness-lib.mjs'", "from '../../../../scripts/verification/harness-lib.mjs'");
replace("path.resolve(__dirname, '..', '..')", "path.resolve(__dirname, '../../../..')");
replace("'docs', 'evidence', 'verification-runs', 'M2F_RAMANAM', RUN_ID", "'docs', 'milestones', 'M2F_FINAL_ACCEPTANCE', 'evidence', 'browser-' + RUN_ID");
replace('tests/e2e/m2f-exceptions-recovery-closure.spec.ts', '--config=docs/milestones/M2F_FINAL_ACCEPTANCE/probes/playwright.config.ts');
const start = source.indexOf('    const rawProof = execFileSync(');
const end = source.indexOf('  } catch (err) {', start);
if (start < 0 || end < 0) throw new Error('Database proof section not found');
source = source.slice(0, start) + "    dbProof = { focusedBrowserProbe: true };\n" + source.slice(end);
replace('  try {\n    provisionOwnedDisposableDatabase', `  try {
    const net = await import('node:net');
    for (const port of [3000, 8080]) {
      const server = net.createServer();
      await new Promise((resolve, reject) => server.once('error', reject).listen(port, '0.0.0.0', resolve));
      await new Promise((resolve) => server.close(resolve));
    }
    provisionOwnedDisposableDatabase`);
writeFileSync(path.join(here, 'run-browser-probe.mjs'), source);
