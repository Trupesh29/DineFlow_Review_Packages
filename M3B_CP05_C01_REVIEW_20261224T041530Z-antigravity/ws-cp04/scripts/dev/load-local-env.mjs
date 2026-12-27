import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPOSITORY_ROOT = path.resolve(SCRIPT_DIR, '../..');
const ROOT_ENV_PATH = path.join(REPOSITORY_ROOT, '.env');

/**
 * Load the ignored root .env for local development only.
 * process.loadEnvFile preserves keys already supplied by the parent process.
 * Test and production environments must pass their own explicit configuration.
 */
export function loadLocalDevelopmentEnv({ envPath = ROOT_ENV_PATH } = {}) {
  if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'production') {
    return { loaded: false, reason: `NODE_ENV=${process.env.NODE_ENV}` };
  }

  // An integration harness may provide only TEST_DATABASE_URL before mapping
  // its owned target to DATABASE_URL. Never fill in the persistent dev target.
  if (process.env.TEST_DATABASE_URL && !process.env.DATABASE_URL) {
    return { loaded: false, reason: 'TEST_DATABASE_URL is present without DATABASE_URL' };
  }

  if (!existsSync(envPath)) {
    return { loaded: false, reason: 'root .env is absent' };
  }

  process.loadEnvFile(envPath);
  return { loaded: true, path: envPath };
}
