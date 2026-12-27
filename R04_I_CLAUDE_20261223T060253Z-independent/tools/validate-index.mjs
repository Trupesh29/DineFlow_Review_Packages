import { createHash } from 'node:crypto'; import { readFileSync, existsSync } from 'node:fs'; import path from 'node:path';
for (const dir of process.argv.slice(2)) {
  const idx = JSON.parse(readFileSync(path.join(dir, 'EVIDENCE_INDEX.json'), 'utf8'));
  const list = Array.isArray(idx) ? idx : (idx.files ?? idx.entries ?? idx.evidence ?? Object.entries(idx).filter(([k,v])=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)).map(([k,v])=>({path:k,sha256:v})));
  let ok = 0, bad = [], missing = [];
  for (const e of list) { const p = e.path ?? e.file ?? e.relPath; const h = e.sha256 ?? e.hash; if (!p || !h) continue; const f = path.isAbsolute(p) ? p : path.join(dir, p); if (!existsSync(f)) { missing.push(p); continue; } (createHash('sha256').update(readFileSync(f)).digest('hex') === h) ? ok++ : bad.push(p); }
  console.log(path.basename(dir), 'entries', list.length, 'ok', ok, 'mismatch', bad.length, bad.slice(0,3).join(','), 'missing', missing.length, missing.slice(0,3).join(','));
}
