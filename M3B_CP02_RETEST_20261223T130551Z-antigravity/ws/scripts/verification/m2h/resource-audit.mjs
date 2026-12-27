import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { validateSha256File, verifyGitTags } from './provenance.mjs';

const PROTECTED_TARGETS = [
  { container: 'dineflow-postgres-dev', user: 'dineflow', dbName: 'dineflow_ramanam' },
  { container: 'dineflow-postgres-dev', user: 'dineflow', dbName: 'dineflow_dev' },
  { container: 'dineflow-postgres-test', user: 'dineflow_test', dbName: 'dineflow_test' },
  { container: 'dineflow-m1a-postgres', user: 'dineflow_spike', dbName: 'dineflow_m1a_spike' },
];

export function listClusterDatabases(container, user) {
  return execFileSync(
    'docker',
    ['exec', container, 'psql', '-U', user, '-d', 'postgres', '-t', '-A', '-c', 'SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY 1;'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
}

export function fingerprintDatabaseDual(container, user, dbName, { execPsql = null } = {}) {
  const query =
    execPsql ??
    ((sql) =>
      execFileSync(
        'docker',
        ['exec', '-i', container, 'psql', '-U', user, '-d', dbName, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'],
        { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
      ).trim());

  const tablesRaw = query(
    "SELECT schemaname || '.' || tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema','_dineflow_verify') ORDER BY 1;",
  );
  const tableNames = tablesRaw.split(/\r?\n/).filter(Boolean);
  const tables = {};
  if (tableNames.length === 0) return { tables };

  const selectStmts = tableNames.map(
    (tbl) =>
      `SELECT '${tbl}' || '::' || coalesce(count(*),0)::text || '|' || md5(coalesce(string_agg(to_jsonb(t)::text, E'\\n' ORDER BY to_jsonb(t)::text), 'empty')) || '::' || coalesce(count(*),0)::text || '|' || md5(coalesce(string_agg(row_to_json(t)::text, '|' ORDER BY row_to_json(t)::text), 'empty')) FROM ${tbl} t;`,
  );
  const batchOut = query(`BEGIN TRANSACTION READ ONLY;\n${selectStmts.join('\n')}\nCOMMIT;\n`);
  for (const line of batchOut.split(/\r?\n/).filter(Boolean)) {
    const parts = line.split('::');
    if (parts.length === 3) {
      tables[parts[0]] = { methodV1Pre: parts[1], methodV2Post: parts[2] };
    }
  }
  return { tables };
}

export async function probeListeningPorts(ports = [80, 443, 3000, 5174, 5175, 5433, 5434, 5435, 8080, 8443]) {
  const result = {};
  for (const port of ports) {
    const busy = await new Promise((resolve) => {
      const srv = net.createServer();
      srv.once('error', () => resolve(true));
      srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(false)));
    });
    result[String(port)] = busy ? 'LISTENING' : 'FREE';
  }
  return result;
}

export async function captureResourceSnapshot(repoRoot, { includeHistoricalFiles = true } = {}) {
  const docker = {
    containers: execFileSync('docker', ['ps', '-a', '--format', '{{.Names}}|{{.Image}}|{{.State}}'], { encoding: 'utf8' })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .sort(),
    volumes: execFileSync('docker', ['volume', 'ls', '--format', '{{.Name}}'], { encoding: 'utf8' })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .sort(),
    networks: execFileSync('docker', ['network', 'ls', '--format', '{{.Name}}'], { encoding: 'utf8' })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .sort(),
  };

  const clusters = {};
  for (const c of [
    { container: 'dineflow-postgres-dev', user: 'dineflow' },
    { container: 'dineflow-postgres-test', user: 'dineflow_test' },
    { container: 'dineflow-m1a-postgres', user: 'dineflow_spike' },
  ]) {
    clusters[c.container] = { databases: listClusterDatabases(c.container, c.user) };
  }

  const protectedDatabases = {};
  for (const t of PROTECTED_TARGETS) {
    protectedDatabases[`${t.container}/${t.dbName}`] = fingerprintDatabaseDual(t.container, t.user, t.dbName);
  }

  let historicalFiles = { checked: 0, mismatches: [] };
  const histPath = path.join(
    repoRoot,
    'docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/historical-file-checks-final.json',
  );
  if (includeHistoricalFiles && existsSync(histPath)) {
    const manifest = JSON.parse(readFileSync(histPath, 'utf8'));
    for (const item of manifest.items ?? []) {
      historicalFiles.checked += 1;
      try {
        validateSha256File(path.join(repoRoot, item.path), item.expected);
      } catch (err) {
        historicalFiles.mismatches.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  return {
    schemaVersion: 1,
    algorithmVersion: 'm2h-dual-v1',
    capturedAt: new Date().toISOString(),
    docker,
    ports: await probeListeningPorts(),
    clusters,
    protectedDatabases,
    tags: verifyGitTags(repoRoot),
    historicalFiles,
  };
}

export function reconcileResourceSnapshots(before, after, { allowedAddedDbs = [] } = {}) {
  const diffs = [];
  const allowedDbSet = new Set(allowedAddedDbs);

  for (const kind of ['containers', 'volumes', 'networks']) {
    const prev = new Set(before.docker?.[kind] ?? []);
    const next = new Set(after.docker?.[kind] ?? []);
    for (const x of next) if (!prev.has(x)) diffs.push(`ADDED_${kind.toUpperCase()}:${x}`);
    for (const x of prev) if (!next.has(x)) diffs.push(`REMOVED_${kind.toUpperCase()}:${x}`);
  }

  for (const [cluster, bInfo] of Object.entries(before.clusters ?? {})) {
    const prev = new Set(bInfo.databases ?? []);
    const next = new Set(after.clusters?.[cluster]?.databases ?? []);
    for (const db of next) if (!prev.has(db) && !allowedDbSet.has(db)) diffs.push(`ADDED_DB:${cluster}/${db}`);
    for (const db of prev) if (!next.has(db)) diffs.push(`REMOVED_DB:${cluster}/${db}`);
  }

  for (const [key, bDb] of Object.entries(before.protectedDatabases ?? {})) {
    const aDb = after.protectedDatabases?.[key];
    if (!aDb) {
      diffs.push(`MISSING_PROTECTED_DB:${key}`);
      continue;
    }
    const allTables = new Set([...Object.keys(bDb.tables ?? {}), ...Object.keys(aDb.tables ?? {})]);
    for (const tbl of allTables) {
      const bRow = bDb.tables?.[tbl];
      const aRow = aDb.tables?.[tbl];
      if (!bRow || !aRow) {
        diffs.push(`TABLE_PRESENCE_MISMATCH:${key}/${tbl}`);
        continue;
      }
      if (bRow.methodV1Pre !== aRow.methodV1Pre || bRow.methodV2Post !== aRow.methodV2Post) {
        diffs.push(`TABLE_HASH_MISMATCH:${key}/${tbl}`);
      }
    }
  }

  for (const [tag, bTag] of Object.entries(before.tags ?? {})) {
    const aTag = after.tags?.[tag];
    if (!aTag || aTag.object !== bTag.object || aTag.commit !== bTag.commit) {
      diffs.push(`TAG_MISMATCH:${tag}`);
    }
  }

  if ((after.historicalFiles?.mismatches ?? []).length > 0) {
    diffs.push(...after.historicalFiles.mismatches.map((m) => `HISTORICAL_FILE:${m}`));
  }

  return {
    passed: diffs.length === 0,
    diffs,
    scopeLimitation:
      'Dual-method SQL row/content hashes prove zero data/row mutations on protected tables and historical file checksums prove immutable historical artifacts; row hashes alone do not verify external DDL/sequence/privilege metadata.',
    beforeCapturedAt: before.capturedAt,
    afterCapturedAt: after.capturedAt,
  };
}
