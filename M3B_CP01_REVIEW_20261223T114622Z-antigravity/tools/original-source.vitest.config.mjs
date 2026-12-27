// Runs the POS tests with WaiterPosPanel.tsx served from the frozen commit. The working tree is not changed.
//   cd F:/DineFlow/apps/operations
//   node node_modules/vitest/vitest.mjs run --cache=false --config <this file> src/features/waiter-pos
import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const OPS = 'F:/DineFlow/apps/operations'; const req = createRequire(`${OPS}/package.json`); const react = (await import(pathToFileURL(req.resolve('@vitejs/plugin-react')).href)).default; const FILE = 'src/features/waiter-pos/WaiterPosPanel.tsx';
const original = execFileSync('git', ['-C', 'F:/DineFlow', 'show', `6f15076bfbf62ee243dd88793ddfbe07f1de7569:apps/operations/${FILE}`], { encoding: 'utf8' });
export default { root: OPS, plugins: [{ name: 'original-panel', enforce: 'pre', load(id) { if (id.split('?')[0].replaceAll('\\', '/').endsWith(FILE)) return original; } }, react()], test: { environment: 'jsdom', testTimeout: 15_000 } };
