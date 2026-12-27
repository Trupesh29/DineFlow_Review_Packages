import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { checkClaimTransition } from './claim-transition-preflight.mjs';

const SCRIPT = fileURLToPath(new URL('./claim-transition-preflight.mjs', import.meta.url));
const SECRET = 'do-not-print-me';

/** A database answering `visits` and `others`; either may be an Error or any odd answer. */
function fake(visits, others, { connect } = {}) {
  const statements = [];
  const answer = (value) => {
    if (value instanceof Error) throw value;
    return value;
  };
  return {
    statements,
    connect: async () => answer(connect),
    query: async (sql) => {
      statements.push(sql);
      if (sql.includes('dining_sessions')) return answer(visits);
      if (sql.includes('pg_stat_activity')) return answer(others);
      return { rows: [] };
    },
    end: async () => {},
  };
}
const n = (value) => ({ rows: [{ n: value }] });
const failure = (code) => Object.assign(new Error(`${SECRET} ${code}`), { code });

test('is ready only with no open visit and nothing else connected', async () => {
  assert.equal((await checkClaimTransition(fake(n(0), n(0)))).ready, true);
  assert.equal((await checkClaimTransition(fake(n(1), n(0)))).ready, false);
  assert.equal((await checkClaimTransition(fake(n(0), n(1)))).ready, false);
});

test('refuses on every kind of failure and never repeats the message', async () => {
  const cases = [
    fake(n(0), n(0), { connect: failure('ECONNREFUSED') }),
    fake(n(0), n(0), { connect: failure('28P01') }),
    fake(failure('57014'), n(0)), // statement timeout
    fake(failure('55P03'), n(0)), // lock timeout
    fake(failure('42P01'), n(0)), // no such table
    fake(n(0), failure('42501')), // not permitted
    ...[undefined, null, {}, { rows: [] }, n(null), n('0'), n(NaN)].flatMap((odd) => [fake(odd, n(0)), fake(n(0), odd)]),
  ];
  for (const client of cases) {
    const result = await checkClaimTransition(client);
    assert.equal(result.ready, false);
    assert.ok(!result.reason.includes(SECRET));
  }
});

test('reads inside a read-only transaction with time limits and changes nothing', async () => {
  const client = fake(n(0), n(0));
  await checkClaimTransition(client);
  assert.equal(client.statements[0], 'BEGIN TRANSACTION READ ONLY');
  assert.match(client.statements[1], /^SET LOCAL statement_timeout = [1-9]\d*$/);
  assert.match(client.statements[2], /^SET LOCAL lock_timeout = [1-9]\d*$/);
  assert.equal(client.statements.at(-1), 'ROLLBACK');
  assert.ok(client.statements.slice(3, -1).every((s) => s.startsWith('SELECT ')));
});

test('the command exits non-zero without a database, with an unusable address and when nothing listens', () => {
  for (const url of [undefined, 'not a url', `postgresql://user:${SECRET}@127.0.0.1:1/none`]) {
    const env = { ...process.env, DATABASE_URL: url };
    if (url === undefined) delete env.DATABASE_URL;
    const run = spawnSync(process.execPath, [SCRIPT], { env, encoding: 'utf8', timeout: 20_000 });
    assert.equal(run.status, 1);
    assert.match(run.stdout, /^REFUSED: /);
    assert.ok(!(run.stdout + run.stderr).includes(SECRET));
  }
});

test('the command gives up on a server that accepts the connection and then says nothing', async () => {
  const sockets = [];
  const server = createServer((s) => sockets.push(s.on('error', () => {})));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const child = spawn(process.execPath, [SCRIPT], { env: { ...process.env, DATABASE_URL: `postgresql://user:${SECRET}@127.0.0.1:${server.address().port}/none` } });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  const status = await new Promise((done) => child.on('exit', done));
  sockets.forEach((s) => s.destroy());
  server.close();
  assert.equal(status, 1);
  assert.match(out, /^REFUSED: /);
});
