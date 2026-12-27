// Loaded with NODE_OPTIONS=--require into every test process. The repository's harness names the shared test server
// (dineflow-postgres-test, port 5435). The order forbids writing there, so every connection and every "docker exec" goes to
// this run's own server instead. The one exception is a read of the protected database dineflow_test, which must be read-only.
const cp = require('node:child_process'), net = require('node:net'), { syncBuiltinESMExports } = require('node:module');
const PORT = Number(process.env.ISOLATE_PORT), BOX = process.env.ISOLATE_CONTAINER, SHARED = 'dineflow-postgres-test';
if (!PORT || [5433, 5434, 5435].includes(PORT) || !/^dineflow-m3b-cp05-[0-9a-f]{8}-pg$/.test(BOX ?? '')) throw new Error('isolation is not configured');
const turn = (v) => (typeof v === 'string' ? v.replace(/(@(?:127\.0\.0\.1|localhost)):5435\//, `$1:${PORT}/`) : v);
if (/prisma[\\/]+build[\\/]+index\.js$/.test(process.argv[1] ?? '')) for (const k of ['DATABASE_URL', 'SHADOW_DATABASE_URL']) if (process.env[k]) process.env[k] = turn(process.env[k]); // its engine is a native program
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) { const o = Array.isArray(a[0]) ? a[0][0] : a[0]; if (o && typeof o === 'object') { if (Number(o.port) === 5435) o.port = PORT; } else if (Number(o) === 5435) a[0] = PORT; return connect.apply(this, a); };
const docker = (file, args) => { if (!/(^|[\\/])docker(\.exe)?$/i.test(String(file)) || !Array.isArray(args) || !args.includes(SHARED)) return args; if (args[0] !== 'exec') { if (args[0] === 'inspect') return args; throw new Error(`isolation: refused docker ${args[0]}`); } const d = args[args.indexOf('-d') + 1]; if (d === 'dineflow_test') { if (!args.some((x) => /^PGOPTIONS=.*default_transaction_read_only=on/.test(x)) && !/^\s*BEGIN TRANSACTION READ ONLY;/.test(args.at(-1))) throw new Error('isolation: refused a writable session on dineflow_test'); return args; } return args.map((x) => (x === SHARED ? BOX : x)); };
for (const k of ['execFileSync', 'spawnSync', 'spawn', 'execFile']) { const f = cp[k]; cp[k] = function (file, args, ...r) { return f.call(this, file, docker(file, args), ...r); }; }
for (const k of ['execSync', 'exec']) { const f = cp[k]; cp[k] = function (c, ...r) { if (String(c).includes(SHARED)) throw new Error('isolation: refused a shell command on the shared server'); return f.call(this, c, ...r); }; }
syncBuiltinESMExports();
