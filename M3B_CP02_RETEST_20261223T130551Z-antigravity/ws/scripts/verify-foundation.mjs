import { execSync } from 'node:child_process';

const steps = [
  { name: 'Build contracts', cmd: 'pnpm --filter @dineflow/contracts build' },
  { name: 'Build api-client', cmd: 'pnpm --filter @dineflow/api-client build' },
  { name: 'Build ui', cmd: 'pnpm --filter @dineflow/ui build' },
  { name: 'Generate Prisma client', cmd: 'pnpm --filter @dineflow/api prisma:generate' },
  { name: 'Typecheck workspace', cmd: 'pnpm typecheck' },
  { name: 'Lint workspace', cmd: 'pnpm lint' },
  { name: 'Build all packages and apps', cmd: 'pnpm build' },
  { name: 'Run unit & component tests', cmd: 'pnpm test' },
];

for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  execSync(step.cmd, { stdio: 'inherit' });
}

console.log('\nFoundation verification passed. Run `pnpm db:up`, `pnpm test:int`, and `pnpm test:e2e` for database and browser verification.');
