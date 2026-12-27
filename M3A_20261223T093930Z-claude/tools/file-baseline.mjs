// Read-only content baseline: tracked + untracked (non-ignored) files. Never prints file contents.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
const [root, out] = process.argv.slice(2);
const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
const ls = (a) => execFileSync('git', ['-C', root, 'ls-files', '-z', ...a], { env, maxBuffer: 1 << 28 }).toString('utf8').split('\0').filter(Boolean);
const sha = (b) => createHash('sha256').update(b).digest('hex');
async function hashAll(list) {
  const res = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: 16 }, async () => {
    while (i < list.length) { const n = i++; const p = list[n]; const abs = path.join(root, p);
      try { const st = await lstat(abs);
        if (st.isSymbolicLink()) { res[n] = { path: p, reparse: true }; continue; }
        if (!st.isFile()) { res[n] = { path: p, notFile: true }; continue; }
        const b = await readFile(abs); res[n] = { path: p, size: b.length, sha256: sha(b) };
      } catch (e) { res[n] = { path: p, unreadable: e.code }; } } }));
  return res; }
const by = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const pack = async (l) => { const files = (await hashAll(l)).sort(by);
  return { count: files.length, bytes: files.reduce((s, f) => s + (f.size || 0), 0),
    unreadable: files.filter((f) => f.unreadable), reparse: files.filter((f) => f.reparse).map((f) => f.path), notFile: files.filter((f) => f.notFile).map((f) => f.path),
    pathListSha256: sha(files.map((f) => f.path).join('\n')), pathListSha256TrailingNewline: sha(files.map((f) => f.path).join('\n') + '\n'),
    contentAggregateSha256: sha(files.map((f) => `${f.sha256 || 'NONE'}  ${f.path}`).join('\n') + '\n'), files }; };
const [tracked, untracked] = await Promise.all([pack(ls([])), pack(ls(['-o', '--exclude-standard']))]);
const doc = { capturedAt: new Date().toISOString(), tracked, untracked };
await writeFile(out, JSON.stringify(doc, null, 1));
for (const k of ['tracked', 'untracked']) { const { files, ...s } = doc[k]; console.log(k, JSON.stringify(s)); }
