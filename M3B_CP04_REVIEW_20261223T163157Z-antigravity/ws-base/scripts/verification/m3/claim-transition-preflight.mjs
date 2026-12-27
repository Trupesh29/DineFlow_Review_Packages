/**
 * M3-I-MIG-04: may direct guest claims be switched on for this database? Only when no visit is OPEN or CLOSING.
 *
 * Order of work: 1. stop every DineFlow API process, 2. run this, 3. deploy and start only on exit code 0.
 * A visit cannot open in between because nothing is running that could open one; any connection still
 * present means step 1 is not done, so that is refused as well. Going back to the old version needs the same check.
 *
 *   DATABASE_URL=... node scripts/verification/m3/claim-transition-preflight.mjs
 *
 * Reads only, prints no connection details, and treats every error, timeout or unexpected answer as a refusal.
 */
import { createRequire } from 'node:module';
import process from 'node:process';
import { pathToFileURL, URL } from 'node:url';

const LIMIT_MS = 5_000;

/** @returns {Promise<{ ready: boolean, reason: string }>} */
export async function checkClaimTransition(client) {
  try {
    await client.connect();
    await client.query('BEGIN TRANSACTION READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${LIMIT_MS}`);
    await client.query(`SET LOCAL lock_timeout = ${LIMIT_MS}`);
    const visits = await client.query("SELECT count(*)::int AS n FROM dining_sessions WHERE status IN ('OPEN', 'CLOSING')");
    const others = await client.query(
      "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid()",
    );
    await client.query('ROLLBACK');
    const [open, connected] = [visits, others].map((r) => r?.rows?.[0]?.n);
    if (!Number.isInteger(open) || !Number.isInteger(connected)) return { ready: false, reason: 'the database gave an unexpected answer' };
    if (open !== 0) return { ready: false, reason: `${open} visit(s) are still open or in checkout; finish them normally first` };
    if (connected !== 0) return { ready: false, reason: `${connected} other connection(s) to this database; stop the application first` };
    return { ready: true, reason: 'no open visits and nothing else connected' };
  } catch (err) {
    // The code only: messages can carry the host, user or database name.
    return { ready: false, reason: `the check could not be completed (${err?.code ?? 'no answer'})` };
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
