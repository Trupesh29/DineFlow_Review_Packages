/**
 * M3-I-MIG-04: may this database be switched to direct guest claims? Only when nothing of the old way is still in progress
 * and the schema is exactly the one the new version was built for.
 *
 * Order of work: 1. stop every DineFlow API process, 2. run this, 3. deploy and start only on exit code 0.
 * A visit cannot open in between because nothing is running that could open one; any connection still
 * present means step 1 is not done, so that is refused as well. Going back to the old version needs the same check.
 *
 *   DATABASE_URL=... node scripts/verification/m3/claim-transition-preflight.mjs
 *
 * Reads only, prints no connection details, and treats every error, timeout or unexpected answer as a refusal.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

const LIMIT_MS = 5_000;
const MIGRATIONS = fileURLToPath(new URL('../../../apps/api/prisma/migrations', import.meta.url));

/** The rules that direct claims rely on the database to enforce, as PostgreSQL itself describes them. */
export const REQUIRED_INDEXES = Object.freeze({
  one_approved_credential_per_session: `CREATE UNIQUE INDEX one_approved_credential_per_session ON public.guest_credentials USING btree (session_id) WHERE (status = 'APPROVED'::"GuestCredentialStatus")`,
  one_active_visit_per_table: `CREATE UNIQUE INDEX one_active_visit_per_table ON public.dining_sessions USING btree (table_id) WHERE (status = ANY (ARRAY['OPEN'::"DiningSessionStatus", 'CLOSING'::"DiningSessionStatus"]))`,
  guest_credentials_token_hash_key: 'CREATE UNIQUE INDEX guest_credentials_token_hash_key ON public.guest_credentials USING btree (token_hash)',
  guest_bootstraps_token_hash_key: 'CREATE UNIQUE INDEX guest_bootstraps_token_hash_key ON public.guest_bootstraps USING btree (token_hash)',
  idempotency_records_actor_scope_operation_idempotency_key_key:
    'CREATE UNIQUE INDEX idempotency_records_actor_scope_operation_idempotency_key_key ON public.idempotency_records USING btree (actor_scope, operation, idempotency_key)',
});

/** The same content with mixed line endings, as it was on disk when the original Ramanam database was migrated. */
const APPLIED_WITH_MIXED_LINE_ENDINGS = Object.freeze({
  '20261213140000_m2b_sessions_guest_credentials_bill': '2a14059efcac36188261207bbdf6e1773d93cab845017fe39dd1fe2d68144c98',
});

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** Name and permitted checksums of every migration in this version. Git may store the same file with either line ending. */
export function readMigrations(dir = MIGRATIONS) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => {
      const lf = readFileSync(path.join(dir, e.name, 'migration.sql'), 'utf8').replaceAll('\r\n', '\n');
      const mixed = APPLIED_WITH_MIXED_LINE_ENDINGS[e.name];
      return { name: e.name, checksums: [sha256(lf), sha256(lf.replaceAll('\n', '\r\n')), ...(mixed ? [mixed] : [])] };
    });
}

/** A check returns nothing when it is satisfied, or why it is not. An answer it does not understand is an Error. */
const unexpected = () => {
  throw new Error('unexpected');
};
const rowsOf = (result) => (Array.isArray(result?.rows) ? result.rows : unexpected());
const none = (describe) => (result) => {
  const n = rowsOf(result)[0]?.n;
  if (!Number.isInteger(n) || n < 0) unexpected();
  return n === 0 ? null : describe(n);
};

function judgeMigrations(result, expected) {
  const rows = rowsOf(result);
  for (const r of rows) {
    if (typeof r?.name !== 'string' || typeof r.checksum !== 'string' || typeof r.finished !== 'boolean' || typeof r.rolled_back !== 'boolean') unexpected();
  }
  if (!expected.length) unexpected();
  const failed = rows.find((r) => !r.finished && !r.rolled_back);
  if (failed) return `migration ${failed.name} did not finish`;
  const applied = rows.filter((r) => r.finished && !r.rolled_back);
  for (const m of expected) {
    const found = applied.filter((r) => r.name === m.name);
    if (found.length === 0) return `migration ${m.name} has not been applied`;
    if (found.length > 1) return `migration ${m.name} is recorded more than once`;
    if (!m.checksums.includes(found[0].checksum)) return `migration ${m.name} was applied with different content`;
  }
  const extra = applied.find((r) => !expected.some((m) => m.name === r.name));
  return extra ? `migration ${extra.name} is not part of this version` : null;
}

function judgeIndexes(result) {
  const rows = rowsOf(result);
  for (const [name, definition] of Object.entries(REQUIRED_INDEXES)) {
    const found = rows.filter((r) => r?.name === name);
    if (found.length === 0) return `the database rule ${name} is missing`;
    if (found.length > 1 || typeof found[0].definition !== 'string' || typeof found[0].usable !== 'boolean') unexpected();
    if (found[0].definition !== definition) return `the database rule ${name} is not the expected one`;
    if (!found[0].usable) return `the database rule ${name} is not in force`;
  }
  return null;
}

/**
 * @param {{ connect(): Promise<unknown>, query(sql: string): Promise<any>, end(): Promise<unknown> }} client
 * @returns {Promise<{ ready: boolean, reason: string, checks: Array<{ name: string, problem: string | null }> }>}
 */
export async function checkClaimTransition(client, migrations = readMigrations()) {
  const CHECKS = [
    ['open visits', "SELECT count(*)::int AS n FROM dining_sessions WHERE status IN ('OPEN', 'CLOSING')", none((n) => `${n} visit(s) are still open or in checkout; finish them normally first`)],
    ['waiting orders', "SELECT count(*)::int AS n FROM orders WHERE decision_status = 'PENDING'", none((n) => `${n} order(s) still wait for a decision; accept, reject or let them expire first`)],
    ['live phones', "SELECT count(*)::int AS n FROM guest_credentials WHERE status IN ('PROVISIONAL', 'APPROVED') AND revoked_at IS NULL AND expires_at > now()", none((n) => `${n} guest phone(s) still have access; release them or close their visits first`)],
    ['migrations', 'SELECT migration_name AS name, checksum, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back FROM _prisma_migrations', (r) => judgeMigrations(r, migrations)],
    ['database rules', "SELECT c.relname AS name, pg_get_indexdef(i.indexrelid) AS definition, (i.indisunique AND i.indisvalid AND i.indisready) AS usable FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public'", judgeIndexes],
    ['other connections', "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid()", none((n) => `${n} other connection(s) to this database; stop the application first`)],
  ];
  const checks = [];
  let at = 'connection';
  try {
    await client.connect();
    await client.query('BEGIN TRANSACTION READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${LIMIT_MS}`);
    await client.query(`SET LOCAL lock_timeout = ${LIMIT_MS}`);
    for (const [name, sql, judge] of CHECKS) {
      at = name;
      checks.push({ name, problem: judge(await client.query(sql)) });
    }
    at = 'end of the check';
    await client.query('ROLLBACK');
    const problems = checks.map((c) => c.problem).filter(Boolean);
    return problems.length
      ? { ready: false, reason: problems.join('; '), checks }
      : { ready: true, reason: 'nothing in progress, all migrations and database rules in place, nothing else connected', checks };
  } catch (err) {
    // The code only: messages can carry the host, user or database name.
    return { ready: false, reason: `the check could not be completed (${at}: ${err?.code ?? 'no usable answer'})`, checks };
  } finally {
    // A connection that never answered may never close either; the process ends regardless.
    void Promise.resolve(client.end()).catch(() => {});
  }
}

async function main() {
  let result = { ready: false, reason: 'DATABASE_URL is not set' };
  if (process.env.DATABASE_URL) {
    try {
      const { Client } = createRequire(new URL('../../../apps/api/package.json', import.meta.url))('pg');
      const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: LIMIT_MS, query_timeout: LIMIT_MS + 1_000 });
      client.on('error', () => {});
      result = await checkClaimTransition(client);
    } catch {
      result = { ready: false, reason: 'the check could not be started' };
    }
  }
  process.stdout.write(`${result.ready ? 'READY' : 'REFUSED'}: ${result.reason}\n`);
  process.exit(result.ready ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
