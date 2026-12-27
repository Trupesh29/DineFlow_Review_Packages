// node record.mjs <pkg>  Runs the static checks one after another; writes exit code, duration and the start of the output.
import { spawnSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const P = process.argv[2], repo = 'F:/DineFlow'; const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
const g = (...a) => ['git', ['-C', repo, 'grep', ...a]];
const runs = [
 ['order writers', ...g('-nE', 'createNumberedOrder\\(|\\border\\.(create|createMany|upsert)\\(|INSERT INTO "?orders"?', 'HEAD', '--', 'apps', 'packages', 'scripts', 'tests')],
 ['number consumers', ...g('-cE', '[dD]isplayNumber|display_number', 'HEAD', '--', 'apps', 'packages', 'scripts', 'tests')],
 ['number parsed or sorted (1 = none)', ...g('-nE', '[dD]isplayNumber.*(sort|localeCompare|split|match|parse)', 'HEAD', '--', 'apps', 'packages')],
 ['row locks in API', ...g('-cE', 'FOR (UPDATE|SHARE|NO KEY)|pg_(try_)?advisory', 'HEAD', '--', 'apps/api/src')],
 ['sequence in migrations (1 = none)', ...g('-niE', 'CREATE SEQUENCE|SERIAL|GRANT', 'HEAD', '--', 'apps/api/prisma/migrations')],
 ['control: tables in migrations', ...g('-cE', 'CREATE TABLE', 'HEAD', '--', 'apps/api/prisma/migrations')],
 ['inventory lines and ledger', 'node', [P + '/tools/make-csv.mjs', repo, P]],
 ['read-only database inventory', 'bash', [P + '/tools/db-inventory.sh'], 'db-inventory.txt'],
 ['earlier packages', 'node', [P + '/tools/packages-all.mjs', P + '/evidence/packages-after.json']],
 ['provenance after', 'bash', [P + '/tools/provenance.sh'], 'provenance-after.txt'],
];
const out = [{ name: 'read-only database inventory, first version', exit: 3, durationMs: null, note: 'Failed: it queried an orders table that dineflow_dev and dineflow_test do not have. Nothing written. Output kept in evidence/db-inventory-first-run-exit3.txt; duration not recorded' }];
for (const [name, cmd, args, save] of runs) { const t = Date.now(); const r = spawnSync(cmd, args, { encoding: 'utf8', env, maxBuffer: 1e8 }); if (save) writeFileSync(`${P}/evidence/${save}`, r.stdout); out.push({ name, command: [cmd, ...args].join(' '), exit: r.status, durationMs: Date.now() - t, lines: r.stdout.split('\n').filter(Boolean).length, stderr: r.stderr.slice(0, 200) }); }
writeFileSync(P + '/VERIFICATION_RUNS.jsonl', out.map((x) => JSON.stringify(x)).join('\n') + '\n'); for (const x of out) console.log(x.exit, x.durationMs, x.lines ?? '', x.name, x.stderr ?? '');
