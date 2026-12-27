// Read-only cross-reference check. node validate.mjs <packageRoot> <repoRoot>
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const [pkg, repo] = process.argv.slice(2); const P = { api: 'apps/api/src/modules/', gst: 'apps/guest/src/', ops: 'apps/operations/src/', mig: 'apps/api/prisma/migrations/', repo: '' };
const errors = []; let citations = 0, links = 0, ids = 0, secrets = 0; const lines = new Map();
const count = (f) => { if (!lines.has(f)) lines.set(f, existsSync(f) ? readFileSync(f, 'utf8').split('\n').length : -1); return lines.get(f); };
const reg = JSON.parse(readFileSync(`${pkg}/REQUIREMENTS_REGISTRY.json`)); const known = new Set([...reg.requirements.map((r) => r.id), ...reg.tests.map((t) => t.id)]);
const risk = readFileSync(`${pkg}/M3A_RISK_REGISTER.md`, 'utf8'); const dec = new Set((risk + readFileSync(`${pkg}/M3A_DECISION_REGISTER.md`, 'utf8')).match(/\b[DRL]-\d\d\b/g)); const audit = readFileSync(`${pkg}/M3A_SOURCE_AUDIT.md`, 'utf8');
for (const f of readdirSync(pkg).filter((n) => /\.(md|json)$/.test(n))) {
  const t = readFileSync(`${pkg}/${f}`, 'utf8'); if (f.endsWith('.json')) JSON.parse(t);
  for (const m of t.matchAll(/(?<![\w-])(api|gst|ops|mig|repo):([\w@./-]+\.(?:tsx?|mjs|sql|css|md|prisma|json))(?::(\d+)(?:-(\d+))?)?/g)) { citations++; const n = count(`${repo}/${P[m[1]]}${m[2]}`); if (n < 0) errors.push(`${f}: missing ${m[0]}`); else if (+(m[4] || m[3] || 0) > n) errors.push(`${f}: line beyond end ${m[0]} (${n})`); }
  if (f.endsWith('.md')) for (const m of t.matchAll(/\]\(([^)#]+)\)/g)) { links++; if (!existsSync(`${pkg}/${m[1]}`)) errors.push(`${f}: broken link ${m[1]}`); }
  for (const m of t.matchAll(/\bM3-(?:[A-Z]+-)*[A-Z]*\d+\b/g)) { ids++; if (!known.has(m[0])) errors.push(`${f}: unknown id ${m[0]}`); }
  for (const m of t.matchAll(/\bD-\d\d\b/g)) if (!dec.has(m[0])) errors.push(`${f}: unknown decision ${m[0]}`);
  for (const m of t.matchAll(/\bF-NEW-\d\d\b/g)) if (!audit.includes(`| ${m[0]} |`)) errors.push(`${f}: unknown finding ${m[0]}`);
  if (/postgres(?:ql)?:\/\/[^\s<]*:[^\s<]*@|df_(?:staff|guest)_\w+=\S+|@ramanam\.demo/.test(t)) { secrets++; errors.push(`${f}: possible credential`); }
}
console.log(JSON.stringify({ citations, links, idReferences: ids, filesCited: lines.size, possibleCredentials: secrets, errors }, null, 1)); process.exit(errors.length ? 1 : 0);
