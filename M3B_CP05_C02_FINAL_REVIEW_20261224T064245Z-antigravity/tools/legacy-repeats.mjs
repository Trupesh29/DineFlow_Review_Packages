import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const W = process.argv[2];
const G = process.argv[3];
const T = path.dirname(fileURLToPath(import.meta.url));
const L = `${W}/apps/api/src/modules/orders/tests/legacy-first-order.int.test.ts`;
const counter = `${G}/races-cp05-legacy-counted.txt`;
copyFileSync(L, `${L}.keep`);
let t = readFileSync(L, 'utf8');
const r1 = "it.each(['reject first', 'accept first'])('rejection against acceptance, %s: one outcome', async";
const r2 = "it('expiry while a rejection waits for its turn: expired once, never both', async";
const r3 = "  beforeEach(() => sessions.resetRateLimiter());";
for (const [k, v] of [[r1, t.includes(r1)], [r2, t.includes(r2)], [r3, t.includes(r3)]]) {
  if (!v) throw new Error('missing needle: ' + k);
}
t = t.replace(r1, "it.each(['reject first', 'accept first'])('rejection against acceptance, %s: one outcome', { repeats: 19 }, async");
t = t.replace(r2, "it('expiry while a rejection waits for its turn: expired once, never both', { repeats: 19 }, async");
t = t.replace(r3, "  beforeEach(async ({ task }) => { sessions.resetRateLimiter(); (await import('node:fs')).appendFileSync(process.env.RACE_COUNTER!, `${task.name}\\n`); });");
writeFileSync(L, t, 'utf8');
writeFileSync(counter, '', 'utf8');
process.env.RACE_COUNTER = counter;
let ec = 1;
try {
  const r = spawnSync(process.execPath, [`${T}/int-order.mjs`, W, `${G}/races-cp05-legacy-counted`, 'legacy-first-order'], { stdio: 'inherit', env: process.env });
  ec = r.status ?? 1;
} finally {
  renameSync(`${L}.keep`, L);
}
const lines = readFileSync(counter, 'utf8').trim().split(/\r?\n/).filter(l => /rejection against|expiry while/.test(l));
const grouped = {};
for (const l of lines) grouped[l] = (grouped[l] ?? 0) + 1;
console.log('LEGACY_RACE_TOTAL:', lines.length, 'GROUPS:', JSON.stringify(grouped));
process.exit(ec || lines.length !== 60 ? 1 : 0);
