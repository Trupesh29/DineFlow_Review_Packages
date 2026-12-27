import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { checkClaimTransition, readMigrations, REQUIRED_INDEXES } from './claim-transition-preflight.mjs';

const SCRIPT = fileURLToPath(new URL('./claim-transition-preflight.mjs', import.meta.url));
const SECRET = 'do-not-print-me';

const n = (value) => ({ rows: [{ n: value }] });
const failure = (code) => Object.assign(new Error(`${SECRET} ${code}`), { code });
const MIGRATIONS = readMigrations();
const migrated = (change = (rows) => rows) =>
  ({ rows: change(MIGRATIONS.map((m) => ({ name: m.name, checksum: m.checksums[0], finished: true, rolled_back: false }))) });
const indexed = (change = (rows) => rows) =>
  ({ rows: change(Object.entries(REQUIRED_INDEXES).map(([name, definition]) => ({ name, definition, usable: true }))) });

/** A database in good order except for what is passed; any answer may be an Error or something odd. */
function fake(visits, others, { connect, orders = n(0), phones = n(0), migrations = migrated(), indexes = indexed() } = {}) {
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
      if (sql.includes('FROM dining_sessions')) return answer(visits);
      if (sql.includes('FROM orders')) return answer(orders);
      if (sql.includes('FROM guest_credentials')) return answer(phones);
      if (sql.includes('FROM _prisma_migrations')) return answer(migrations);
      if (sql.includes('FROM pg_index')) return answer(indexes);
      if (sql.includes('pg_stat_activity')) return answer(others);
      return { rows: [] };
    },
    end: async () => {},
  };
}

test('is ready only with no open visit and nothing else connected', async () => {
  assert.equal((await checkClaimTransition(fake(n(0), n(0)))).ready, true);
  assert.equal((await checkClaimTransition(fake(n(1), n(0)))).ready, false);
  assert.equal((await checkClaimTransition(fake(n(0), n(1)))).ready, false);
});

test('refuses while an order waits or a phone still has access, and says how many', async () => {
  const waiting = await checkClaimTransition(fake(n(0), n(0), { orders: n(2) }));
  assert.deepEqual([waiting.ready, /^2 order\(s\) still wait/.test(waiting.reason)], [false, true]);
  const live = await checkClaimTransition(fake(n(0), n(0), { phones: n(3) }));
  assert.deepEqual([live.ready, /^3 guest phone\(s\) still have access/.test(live.reason)], [false, true]);
  const all = await checkClaimTransition(fake(n(1), n(1), { orders: n(1), phones: n(1) }));
  assert.equal(all.reason.split('; ').length >= 4, true, 'every problem is named at once');
});

test('refuses a missing, failed, altered, repeated or unknown migration by name', async () => {
  const [first, last] = [MIGRATIONS[0].name, MIGRATIONS.at(-1).name];
  const edit = (name, change) => (rows) => rows.map((r) => (r.name === name ? { ...r, ...change } : r));
  const row = { name: last, checksum: MIGRATIONS.at(-1).checksums[0], finished: true, rolled_back: false };
  const cases = [
    [(rows) => rows.slice(1), first, 'has not been applied'],
    [(rows) => rows.slice(0, -1), last, 'has not been applied'],
    [edit(last, { finished: false }), last, 'did not finish'],
    [edit(last, { rolled_back: true }), last, 'has not been applied'],
    [edit(first, { checksum: 'f'.repeat(64) }), first, 'different content'],
    [(rows) => [...rows, row], last, 'more than once'],
    [(rows) => [...rows, { ...row, name: '20990101000000_future' }], '20990101000000_future', 'not part of this version'],
  ];
  for (const [change, name, why] of cases) {
    const result = await checkClaimTransition(fake(n(0), n(0), { migrations: migrated(change) }));
    assert.equal(result.ready, false, why);
    assert.ok(result.reason.includes(name) && result.reason.includes(why), result.reason);
  }
  const retried = migrated((rows) => [...rows, { ...row, checksum: 'old', finished: false, rolled_back: true }]);
  assert.equal((await checkClaimTransition(fake(n(0), n(0), { migrations: retried }))).ready, true, 'an attempt that was rolled back and repeated is fine');
  assert.equal((await checkClaimTransition(fake(n(0), n(0), { migrations: migrated((rows) => rows.map((r, i) => ({ ...r, checksum: MIGRATIONS[i].checksums[1] }))) }))).ready, true, 'the same file with the other line ending is fine');
  assert.equal((await checkClaimTransition(fake(n(0), n(0)), [])).ready, false, 'no migrations to compare with is no proof');
});

test('recognises every migration file exactly as it is checked out here', () => {
  const dir = new URL('../../../apps/api/prisma/migrations/', import.meta.url);
  for (const m of MIGRATIONS) {
    const onDisk = createHash('sha256').update(readFileSync(new URL(`${m.name}/migration.sql`, dir))).digest('hex');
    assert.ok(m.checksums.includes(onDisk), m.name);
  }
  assert.equal(MIGRATIONS.length, 10);
});

test('refuses when a database rule is missing, different or not in force', async () => {
  for (const name of Object.keys(REQUIRED_INDEXES)) {
    const edit = (change) => indexed((rows) => rows.map((r) => (r.name === name ? { ...r, ...change } : r)));
    for (const [indexes, why] of [
      [indexed((rows) => rows.filter((r) => r.name !== name)), 'is missing'],
      [edit({ definition: REQUIRED_INDEXES[name].replace('UNIQUE ', '') }), 'is not the expected one'],
      [edit({ definition: `${REQUIRED_INDEXES[name]} WHERE false` }), 'is not the expected one'],
      [edit({ usable: false }), 'is not in force'],
    ]) {
      const result = await checkClaimTransition(fake(n(0), n(0), { indexes }));
      assert.equal(result.ready, false);
      assert.ok(result.reason.includes(name) && result.reason.includes(why), result.reason);
    }
  }
});

test('refuses on every kind of failure and never repeats the message', async () => {
  const cases = [
    fake(n(0), n(0), { connect: failure('ECONNREFUSED') }),
    fake(n(0), n(0), { connect: failure('28P01') }),
    fake(failure('57014'), n(0)), // statement timeout
    fake(failure('55P03'), n(0)), // lock timeout
    fake(failure('42P01'), n(0)), // no such table
    fake(n(0), failure('42501')), // not permitted
    ...[undefined, null, {}, { rows: [] }, n(null), n('0'), n(NaN)].flatMap((odd) => [
      fake(odd, n(0)), fake(n(0), odd), fake(n(0), n(0), { orders: odd ?? {} }), fake(n(0), n(0), { phones: odd ?? {} }),
    ]),
    ...['orders', 'phones', 'migrations', 'indexes'].map((part) => fake(n(0), n(0), { [part]: failure('42P01') })),
    ...[{}, { rows: null }, { rows: [] }, { rows: [{}] }, { rows: [null] }].flatMap((odd) => [fake(n(0), n(0), { migrations: odd }), fake(n(0), n(0), { indexes: odd })]),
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
