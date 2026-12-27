// Read-only snapshot. No database connection, no docker state change, no env/secret fields read.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const x = promisify(execFile);
const REPO = 'F:/DineFlow', PKGS = 'F:/DineFlow-Review-Packages';
const [out, ownRun] = process.argv.slice(2);
const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
const run = async (c, a) => (await x(c, a, { env, maxBuffer: 1 << 28 })).stdout.split(/\r?\n/).filter(Boolean);
const sha = (b) => createHash('sha256').update(b).digest('hex');
async function walk(root, rel = '', acc = [], reparse = []) {
  let ents; try { ents = await readdir(path.join(root, rel), { withFileTypes: true }); } catch (e) { return { acc, reparse, missing: e.code }; }
  for (const e of ents) { const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) reparse.push(r); else if (e.isDirectory()) await walk(root, r, acc, reparse); else acc.push(r); }
  return { acc, reparse }; }
async function hashTree(root, skip) {
  let { acc, reparse, missing } = await walk(root); if (skip) acc = acc.filter((f) => !skip(f)); acc.sort();
  const h = {}, unreadable = []; let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < acc.length) { const f = acc[i++];
    try { h[f] = sha(await readFile(path.join(root, f))); } catch (e) { unreadable.push(`${f}:${e.code}`); } } }));
  return { count: acc.length, aggregate: sha(acc.map((f) => `${h[f] ?? 'NONE'}  ${f}`).join('\n')), unreadable, reparse, missing, files: h }; }
const HIST = `${REPO}/docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/historical-file-checks-final.json`;
async function historical() { const m = JSON.parse(await readFile(HIST, 'utf8')); const bad = [];
  await Promise.all(m.items.map(async (it) => { try { const g = sha(await readFile(path.join(REPO, it.path))); if (g !== String(it.expected).toLowerCase()) bad.push({ path: it.path, got: g, expected: it.expected }); } catch (e) { bad.push({ path: it.path, error: e.code }); } }));
  return { checked: m.items.length, mismatches: bad }; }
const DIST = ['apps/api/dist', 'apps/guest/dist', 'apps/operations/dist', 'packages/api-client/dist', 'packages/contracts/dist', 'packages/ui/dist'];
const pkgNames = (await readdir(PKGS, { withFileTypes: true })).filter((e) => e.isDirectory() && e.name !== ownRun && ['00 - Archive Index','FH03_Source_Review_20261221T093155Z','PUB04D3_20261222T103942Z-codex','R04P01_20261222T130500Z-r04p01','R04_K_20261223T053812Z-codex'].includes(e.name)).map((e) => e.name).sort();
const fmt = '{{.Name}}|{{.Id}}|{{.Config.Image}}|{{.State.Status}}|{{.State.StartedAt}}|{{.HostConfig.RestartPolicy.Name}}|{{range .Mounts}}{{.Type}}:{{if eq .Type "volume"}}{{.Name}}{{else}}{{.Source}}{{end}}>{{.Destination}},{{end}}';
const [head, tree, branch, dirty, staged, refs, worktrees, stash, ids, volumes, networks, listeners, disk, hist, dist, pkgs] = await Promise.all([
  run('git', ['-C', REPO, 'rev-parse', 'HEAD']), run('git', ['-C', REPO, 'rev-parse', 'HEAD^{tree}']), run('git', ['-C', REPO, 'branch', '--show-current']),
  run('git', ['-C', REPO, 'status', '--porcelain', '--untracked-files=no']), run('git', ['-C', REPO, 'diff', '--cached', '--name-only']),
  run('git', ['-C', REPO, 'for-each-ref', '--format=%(refname) %(objecttype) %(objectname) %(*objectname) %(upstream)']), run('git', ['-C', REPO, 'worktree', 'list']), run('git', ['-C', REPO, 'stash', 'list']),
  run('docker', ['ps', '-aq', '--no-trunc']), run('docker', ['volume', 'ls', '--format', '{{.Name}}']), run('docker', ['network', 'ls', '--format', '{{.ID}} {{.Name}} {{.Driver}}']),
  run('powershell', ['-NoProfile', '-c', "Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 80,443,3000,3010,3046,3048,3068,5173,5174,5175,5433,5434,5435,5436,5446,5448,5468,8080,8090,8096,8098,8118,8443,8463 } | ForEach-Object { \"$($_.LocalAddress):$($_.LocalPort)\" } | Sort-Object -Unique"]),
  run('powershell', ['-NoProfile', '-c', "Get-PSDrive C,D,F | ForEach-Object { \"$($_.Name)=$([math]::Round($_.Free/1GB,2))\" }"]),
  historical(), Promise.all(DIST.map(async (d) => [d, await hashTree(`${REPO}/${d}`)])), Promise.all(pkgNames.map(async (n) => [n, await hashTree(`${PKGS}/${n}`)])),
]);
const containers = await run('docker', ['inspect', '--format', fmt, ...ids]);
const doc = { capturedAt: new Date().toISOString(), databases: 'NOT_RUN - no read-only credential exists (only superuser roles recorded in R04 snapshot); no DB connection opened',
  git: { head: head[0], tree: tree[0], branch: branch[0], dirty, staged, refs: refs.sort(), worktrees, stash }, containers: containers.sort(), volumes: volumes.sort(), networks: networks.sort(), listeners, diskFreeGiB: disk,
  historicalFiles: hist, dist: Object.fromEntries(dist), packages: Object.fromEntries(pkgs) };
await writeFile(out, JSON.stringify(doc, null, 1));
console.log(JSON.stringify({ head: head[0], branch: branch[0], dirty: dirty.length, staged: staged.length, refs: refs.length, tags: refs.filter((r) => r.startsWith('refs/tags/')).length, containers: containers.length, volumes: volumes.length, networks: networks.length, listeners, disk, hist: { checked: hist.checked, mismatches: hist.mismatches.length }, dist: dist.map(([d, v]) => [d, v.count]), pkgs: pkgs.map(([n, v]) => [n, v.count, v.unreadable.length, v.reparse.length]) }, null, 0));
