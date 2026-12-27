// Run-owned Linux API runtime for the containerised M2G verification topology.
//
// nginx and the API run as containers on one run-owned bridge network (the shape of
// infrastructure/nginx.conf: proxy_pass http://api:3000). This removes the Docker Desktop
// host-gateway hop (container -> 192.168.65.254 -> Windows process) on which isolated
// connect-phase stalls produced browser HTTP 504s (see M2H CLAUDE_AUTONOMOUS_RECOVERY T2_DIAGNOSIS).
//
// The runtime is built from the committed HEAD tree (git archive), never from the working tree,
// into a run-owned Docker volume using the pinned Node 24.24.0 Alpine image and a frozen lockfile.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { toDbSuffix } from '../harness-lib.mjs';

export const API_RUNTIME_IMAGE = 'node:24.24.0-alpine';
export const API_RUNTIME_PNPM = '11.29.1';
export const API_CONTAINER_PORT = 3000;
export const PLATFORM_NETWORK = 'dineflow-platform_default';
export const PLATFORM_DB_CONTAINER = 'dineflow-postgres-test';
export const PLATFORM_DB_INTERNAL_PORT = '5432';

const STATIC_ARCHIVE_PATHS = Object.freeze([
  'apps/api',
  'packages/contracts',
  'scripts/dev/load-local-env.mjs',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.base.json',
  '.node-version',
]);

const OWNED_NAME_RE = /^dineflow-m2g-[a-z0-9][a-z0-9_.-]{0,50}$/;

export function assertOwnedResourceName(name) {
  if (typeof name !== 'string' || !OWNED_NAME_RE.test(name)) {
    throw new Error(`Refusing non run-owned verification resource name "${name}"`);
  }
  return name;
}

export function apiRuntimeVolumeName(runId) {
  return assertOwnedResourceName(`dineflow-m2g-apirt-${toDbSuffix(runId)}`.slice(0, 63));
}

export function runtimeArchivePaths(workspaceManifests) {
  const manifests = workspaceManifests.filter((p) => /^(apps|packages)\/[^/]+\/package\.json$/.test(p));
  return [...STATIC_ARCHIVE_PATHS, ...manifests];
}

/**
 * Build the run-owned Linux runtime volume. The volume is registered with the caller's
 * ResourceRegistry immediately after creation so that any later failure still removes it.
 */
export function prepareApiRuntime({ runId, registry, root, exec = execFileSync, log = console.log }) {
  if (!registry || typeof registry.registerVolume !== 'function') {
    throw new Error('prepareApiRuntime requires a ResourceRegistry with registerVolume');
  }
  const started = Date.now();
  const volume = apiRuntimeVolumeName(runId);
  const sourceSha = exec('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  if (!/^[0-9a-f]{40}$/.test(sourceSha)) throw new Error('Unable to resolve committed HEAD for API runtime');

  exec('docker', ['volume', 'create', '--label', `dineflow.verify.run=${runId}`, volume], { stdio: 'ignore' });
  registry.registerVolume(volume);

  const manifests = exec('git', ['ls-files', 'apps/*/package.json', 'packages/*/package.json'], { cwd: root, encoding: 'utf8' })
    .split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const archive = exec('git', ['archive', '--format=tar', sourceSha, ...runtimeArchivePaths(manifests)], {
    cwd: root, maxBuffer: 256 * 1024 * 1024,
  });
  exec('docker', ['run', '--rm', '-i', '-v', `${volume}:/app`, API_RUNTIME_IMAGE, 'tar', '-x', '-C', '/app'], {
    input: archive, stdio: ['pipe', 'ignore', 'pipe'],
  });

  const store = path.join(root, '.verification-cache', 'pnpm-store').replace(/\\/g, '/');
  const cache = path.join(root, '.verification-cache', 'pnpm-cache').replace(/\\/g, '/');
  const script = [
    'set -e',
    `corepack enable && corepack prepare pnpm@${API_RUNTIME_PNPM} --activate >/dev/null`,
    'pnpm install --frozen-lockfile --prefer-offline --filter "@dineflow/api..." --store-dir /pnpm-store --cache-dir /pnpm-cache --reporter=silent',
    'pnpm --filter @dineflow/contracts build',
    'pnpm --filter @dineflow/api prisma:generate',
    'pnpm --filter @dineflow/api build',
    'test -f apps/api/dist/main.js',
  ].join(' && ');
  exec('docker', [
    'run', '--rm',
    '-v', `${volume}:/app`,
    '-v', `${store}:/pnpm-store`,
    '-v', `${cache}:/pnpm-cache`,
    '-w', '/app',
    API_RUNTIME_IMAGE, 'sh', '-c', script,
  ], { stdio: ['ignore', 'ignore', 'inherit'] });

  const runtime = { volume, image: API_RUNTIME_IMAGE, sourceSha, prepareMs: Date.now() - started };
  log(`[m2g-api-runtime] Prepared ${volume} from ${sourceSha} in ${runtime.prepareMs}ms`);
  return runtime;
}

/**
 * Derive the in-network DATABASE_URL for the API container from the already validated host URL
 * (127.0.0.1:5435/<owned db>). Only host and port change; database, user and query are preserved.
 */
export function deriveContainerDatabaseUrl(hostUrl, { expectedDbName, assertHostTarget }) {
  if (typeof assertHostTarget !== 'function') throw new Error('deriveContainerDatabaseUrl requires assertHostTarget');
  assertHostTarget(hostUrl, { expectedDbName, expectedPort: '5435' });
  const parsed = new URL(hostUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (dbName !== expectedDbName) throw new Error(`Container DB "${dbName}" does not match run-owned "${expectedDbName}"`);
  parsed.hostname = PLATFORM_DB_CONTAINER;
  parsed.port = PLATFORM_DB_INTERNAL_PORT;
  return parsed.toString();
}

/** Accept only a single private IPv4 CIDR between /16 and /30 as the API's trusted proxy range. */
export function assertRunSubnet(subnet) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(String(subnet ?? '').trim());
  if (!m) throw new Error(`Run network subnet "${subnet}" is not a single IPv4 CIDR`);
  const octets = m.slice(1, 5).map(Number);
  const prefix = Number(m[5]);
  if (octets.some((o) => o > 255) || prefix < 16 || prefix > 30) {
    throw new Error(`Run network subnet "${subnet}" is out of the accepted range (/16../30)`);
  }
  const [a, b] = octets;
  const isPrivate = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  if (!isPrivate) throw new Error(`Run network subnet "${subnet}" is not private`);
  return `${octets.join('.')}/${prefix}`;
}

export function containerApiEnvironment({ databaseUrl, corsOrigin, trustProxy, runId, demoPassword, source = process.env }) {
  const env = {
    DATABASE_URL: databaseUrl,
    DEMO_SEED_ENABLED: 'true',
    DEMO_STAFF_PASSWORD: demoPassword,
    DINEFLOW_DATASET: 'ramanam',
    HOST: '0.0.0.0',
    PORT: String(API_CONTAINER_PORT),
    NODE_ENV: 'development',
    CORS_ORIGINS: corsOrigin,
    TRUST_PROXY: trustProxy,
    DINEFLOW_VERIFY_LIFECYCLE: '1',
    DINEFLOW_VERIFY_RUN_ID: runId,
  };
  // Preserve optional API tuning exactly as the host process would have inherited it.
  for (const key of ['LOG_LEVEL', 'STAFF_SESSION_TTL_SECONDS', 'LOGIN_RATE_LIMIT_MAX', 'LOGIN_IP_RATE_LIMIT_MAX', 'LOGIN_RATE_LIMIT_WINDOW_SECONDS', 'TZ']) {
    if (source[key]) env[key] = source[key];
  }
  return env;
}
