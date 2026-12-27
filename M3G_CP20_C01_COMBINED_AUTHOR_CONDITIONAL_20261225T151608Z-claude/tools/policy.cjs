// What a gate may ask of Docker. Pure: decides and rewrites, starts nothing. Anything not listed is refused.
// ctx: { root, label, run, test, m1a, net, kind(name, type) -> 'own' | 'other' | 'none' }
const TEST = 'dineflow-postgres-test', M1A = 'dineflow-m1a-postgres', DEV = 'dineflow-postgres-dev', PLATFORM = 'dineflow-platform_default';
const SHARED = new Set([TEST, M1A, DEV, 'dineflow-local-proxy', 'dineflow-r04env-pg-0656', 'dineflow-r04k-pg-0541']);
const PROTECTED_DB = { [DEV]: ['dineflow_ramanam', 'dineflow_dev', 'postgres'], [TEST]: ['dineflow_test'], [M1A]: ['dineflow_m1a_spike'] };
const IMAGES = [/^node:24\.24\.0-alpine$/, /^nginx:alpine$/, /^postgres:17-alpine(@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73)?$/];
const WRITES = /\b(INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|COPY|VACUUM|ANALYZE|REINDEX|CLUSTER|REFRESH|CALL|DO|SET|RESET|LOCK|NOTIFY|PREPARE|EXECUTE|WRITE|nextval|setval|set_config|pg_terminate_backend|pg_cancel_backend|pg_reload_conf|dblink|lo_import|lo_export)\b/i;
class Refused extends Error { constructor(m) { super(`ISOLATION REFUSED: ${m}`); this.code = 'ISOLATION_REFUSED'; } }
const no = (m) => { throw new Refused(m); };
const VALUE = new Set(['--name', '--label', '--network', '--network-alias', '--restart', '-p', '-v', '-e', '-w']); const FLAG = new Set(['-d', '--rm', '-i']);

function execArgs(a, input, ctx) {
  let i = 1; const pre = []; while (a[i]?.startsWith('-')) { if (a[i] === '-i') pre.push(a[i++]); else if (a[i] === '-e') { pre.push(a[i], a[i + 1]); i += 2; } else no(`docker exec option ${a[i]}`); }
  const box = a[i], rest = a.slice(i + 1);
  if (![TEST, M1A, DEV].includes(box)) { if (ctx.kind(box, 'container') === 'other') no(`docker exec in ${box}, which is not of this run`); return { args: a, why: 'own container' }; }
  if (rest[0] !== 'psql') no(`docker exec ${rest[0]} in ${box}`);
  let user = null, db = null, sql = input == null ? '' : String(input); for (let k = 1; k < rest.length; k++) { const x = rest[k]; if (['-U', '-d', '-v', '-c', '-tAc', '-Atc'].includes(x)) { const v = rest[++k]; if (x === '-U') user = v; else if (x === '-d') db = v; else if (x !== '-v') sql += `\n${v}`; else if (v !== 'ON_ERROR_STOP=1') no(`psql variable ${v}`); } else if (!['-X', '-q', '-t', '-A'].includes(x)) no(`psql option ${x}`); }
  if (!db) no('psql without a database');
  if (/^\s*\\/m.test(sql)) no('psql command with a backslash');
  if (PROTECTED_DB[box].includes(db)) { // the real one: only to be looked at
    if (WRITES.test(sql.replace(/'(?:[^']|'')*'/g, "''"))) no(`writing SQL for protected ${box}/${db}`);
    return { args: ['exec', ...pre.filter((x, k) => x === '-i' && k === pre.indexOf('-i')), '-e', 'PGOPTIONS=-c default_transaction_read_only=on', box, ...rest], why: `read-only look at protected ${db}`, note: true };
  }
  if (box === DEV) no(`database ${db} on ${DEV}`);
  if (db !== 'postgres' && !/^dineflow_verify_[a-z0-9_]{6,48}$/.test(db)) no(`database ${db} on ${box}`);
  return { args: ['exec', ...pre, box === TEST ? ctx.test : ctx.m1a, ...rest], why: `${box} -> own server`, note: true };
}
function startArgs(a, ctx) {
  const out = [a[0], '--label', `${ctx.label}=${ctx.run}`]; let i = 1;
  for (; a[i]?.startsWith('-'); i++) { const x = a[i]; if (FLAG.has(x)) { out.push(x); continue; } if (!VALUE.has(x)) no(`docker ${a[0]} option ${x}`); let v = a[++i]; if (v === undefined) no(`docker ${a[0]} ${x} without a value`);
    if (x === '--name' && (SHARED.has(v) || !/^dineflow-(nginx|client|m2[a-h]|m3b)-[a-z0-9_.-]+$/i.test(v))) no(`container name ${v}`);
    if (x === '--network' && ctx.kind(v, 'network') === 'other') no(`network ${v} is not of this run`);
    if (x === '-p') { const m = /^(?:127\.0\.0\.1:)?(\d+):(\d+)$/.exec(v); if (!m) no(`port ${v}`); if (['5433', '5434', '5435'].includes(m[1])) no(`protected port ${m[1]}`); v = `127.0.0.1:${m[1]}:${m[2]}`; }
    if (x === '-v') { const m = /^([A-Za-z]:[\\/][^:]*|[^:\\/]+):(\/[^:]*)(:ro)?$/.exec(v); if (!m) no(`mount ${v}`); if (/^[A-Za-z]:/.test(m[1])) { const p = require('node:path').resolve(m[1]).toLowerCase(), r = require('node:path').resolve(ctx.root).toLowerCase(); if (!p.startsWith(r + require('node:path').sep)) no(`mount from outside the copy: ${m[1]}`); } else if (ctx.kind(m[1], 'volume') === 'other') no(`volume ${m[1]} is not of this run`); }
    out.push(x, v); }
  if (!IMAGES.some((r) => r.test(a[i] ?? ''))) no(`image ${a[i]}`); // Rule 12, approved by the owner on 25 December: the one container of M1 stage 2 (clean install, build and unit tests) sees 4 of the 12 cores, because the computer has too little memory for 12 test workers at once.
  const stage2 = a[0] === 'run' && a[i] === 'node:24.24.0-alpine' && out.some((x) => x.endsWith(':/src:ro')) && /&& pnpm build && pnpm test$/.test(a.at(-1)); if (stage2) out.push('--cpuset-cpus=0-3'); return { args: [...out, ...a.slice(i)], why: stage2 ? 'own container, 4 cores (rule 12)' : 'own container', note: true };
}
const own = (n, type, ctx, verb) => { if (!n || n.startsWith('-')) no(`${verb} ${n}`); if (SHARED.has(n) || n === PLATFORM || ctx.kind(n, type) === 'other') no(`${verb} ${type} ${n}, which is not of this run`); };
const LOOK = { ps: true, version: true, images: true };
exports.decide = function decide(args, input, ctx) {
  const a = args.map(String), c = a[0]; const map = (x) => x.replaceAll(TEST, ctx.test).replaceAll(M1A, ctx.m1a);
  if (LOOK[c]) return { args: a, why: 'look' };
  if (c === 'context') return a.length === 2 && a[1] === 'show' ? { args: a, why: 'look' } : no(`docker ${a.join(' ')}`);
  if (c === 'compose') return a.join(' ') === 'compose up -d --wait' ? { compose: true, why: 'compose up not passed on; the servers are only looked at', note: true } : no(`docker ${a.join(' ')}`);
  if (c === 'exec') return execArgs(a, input, ctx);
  if (c === 'run' || c === 'create') return startArgs(a, ctx);
  if (['inspect', 'stats', 'events', 'logs'].includes(c)) { if (a.some((x) => x.includes(DEV))) no(`${c} of ${DEV}`); return { args: a.map(map), platform: c === 'inspect', names: c !== 'inspect', why: 'look at own server' }; }
  if (c === 'rm') { const n = a.slice(1).filter((x) => x !== '-f'); if (!n.length) no('docker rm'); n.forEach((x) => own(x, 'container', ctx, 'rm')); return { args: a, why: 'remove own container', note: true }; }
  if (c === 'start') { if (a[1] !== '--attach' || a.length !== 3) no(`docker ${a.join(' ')}`); own(a[2], 'container', ctx, 'start'); if (ctx.kind(a[2], 'container') !== 'own') no(`start ${a[2]}`); return { args: a, why: 'start own container', note: true }; }
  if (c === 'network' || c === 'volume') {
    if (a[1] === 'ls' || (c === 'network' && a[1] === 'inspect')) return { args: a, why: 'look' };
    if (a[1] === 'create') { const n = a.at(-1); if (!/^dineflow-(verify|m2g|m3b)-[a-z0-9_.-]+$/i.test(n) || ctx.kind(n, c) !== 'none') no(`${c} create ${n}`); for (let i = 2; i < a.length - 1; i += 2) if (a[i] !== '--label') no(`${c} create ${a[i]}`); return { args: [c, 'create', '--label', `${ctx.label}=${ctx.run}`, ...a.slice(2)], why: `own ${c}`, note: true }; }
    if (a[1] === 'rm') { if (a.length !== 3) no(`docker ${a.join(' ')}`); own(a[2], c, ctx, 'rm'); return { args: a, why: `remove own ${c}`, note: true }; }
    if (c === 'network' && a[1] === 'connect' && a.length === 4 && a[2] === PLATFORM) { if (ctx.kind(a[3], 'container') !== 'own') no(`network connect ${a[3]}`); return { args: ['network', 'connect', ctx.net, a[3]], why: 'platform network -> own network', note: true }; }
  }
  return no(`docker ${a.slice(0, 4).join(' ')}`);
};
// cmd.exe quoting as the gates use it: "..." groups, \" inside is a quote
exports.words = function words(s) { const out = []; let cur = null, q = false; for (let i = 0; i < s.length; i++) { const ch = s[i]; if (ch === '\\' && s[i + 1] === '"') { cur = (cur ?? '') + '"'; i++; } else if (ch === '"') { q = !q; cur ??= ''; } else if (!q && /\s/.test(ch)) { if (cur !== null) out.push(cur); cur = null; } else { if (!q && /[&|<>^%;]/.test(ch)) no(`shell character ${ch} in a docker command`); cur = (cur ?? '') + ch; } } if (q) no('open quote'); if (cur !== null) out.push(cur); return out; };
exports.mentionsDocker = (s) => /(^|[&|;(]|\s)(?:"?[A-Za-z]:[^"|&;]*[\\/])?docker(?:\.exe)?"?\s/i.test(` ${s} `);
exports.PLATFORM = PLATFORM; exports.Refused = Refused; exports.SHARED = SHARED; exports.TEST = TEST; exports.M1A = M1A; exports.DEV = DEV;
