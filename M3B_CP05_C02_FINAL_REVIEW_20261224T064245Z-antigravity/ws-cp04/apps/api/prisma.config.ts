import { defineConfig } from 'prisma/config';
import { loadLocalDevelopmentEnv } from '../../scripts/dev/load-local-env.mjs';

loadLocalDevelopmentEnv();

const commandArgs = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
const command = commandArgs.at(-1) ?? '';
const databaseFreeCommands = new Set(['generate', 'format', 'validate', 'version', 'help']);
const databaseUrl = process.env.DATABASE_URL;
const helpRequested = process.argv.some((arg) => arg === '--help' || arg === '-h');

if (!databaseUrl && !databaseFreeCommands.has(command) && !helpRequested) {
  throw new Error(
    `DATABASE_URL is required for Prisma command "${command || 'unknown'}". ` +
      'For local development, copy .env.example to the repository root .env; ' +
      'for tests or deployment, pass the intended database URL explicitly.',
  );
}

// Prisma client generation validates that a datasource URL exists but does not
// connect to PostgreSQL. This sentinel is used only for database-free commands.
const GENERATION_ONLY_URL =
  'postgresql://generate_only:unused@127.0.0.1:1/dineflow_prisma_generate_only?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: databaseUrl ?? GENERATION_ONLY_URL,
  },
});
