import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const walk = (root) => { const out = {}; const w = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); const rel = path.relative(root, p).split(path.sep).join('/'); if (e.isDirectory()) w(p); else out[rel] = sha(readFileSync(p)); } }; if (existsSync(root)) w(root); return out; };
const K = 'F:/DineFlow-Review-Packages/R04_K_20261223T053812Z-codex';
const dirs = ['apps/api/dist','apps/guest/dist','apps/operations/dist','packages/api-client/dist','packages/contracts/dist','packages/ui/dist'];
const snaps = {
  r04kBefore: JSON.parse(readFileSync(`${K}/evidence/preflight/before.json`,'utf8')).dist,
  r04iAfterResume: JSON.parse(readFileSync('F:/DineFlow-Review-Packages/R04_I_20261223T041609Z-codex/evidence/preflight/after-resume.json','utf8')).dist,
  r04iBefore: JSON.parse(readFileSync('F:/DineFlow-Review-Packages/R04_I_20261223T041609Z-codex/evidence/preflight/before-resume-20261223T042556Z.json','utf8')).dist,
};
const mine = JSON.parse(readFileSync(process.argv[2],'utf8')).dist;
const J = JSON.stringify;
const res = {};
for (const d of dirs) {
  const backup = walk(`${K}/dist-backup/${d}`);
  const cmp = (o) => J(Object.fromEntries(Object.entries(o[d]||{}).sort())) === J(Object.fromEntries(Object.entries(backup).sort()));
  res[d] = { backupFiles: Object.keys(backup).length, eqR04kBefore: cmp(snaps.r04kBefore), eqR04iBefore: cmp(snaps.r04iBefore), eqR04iAfterResume: cmp(snaps.r04iAfterResume), eqCurrentLive: cmp(mine) };
}
console.log(J(res, null, 1));
