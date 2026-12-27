import { execSync } from 'node:child_process';

function run(cmd, env = process.env) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', env });
}

console.log('=== DineFlow M1-FC Independent Verification ===');
run('docker ps --format "table {{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}"');
run('docker exec dineflow-postgres-dev psql -U dineflow -d dineflow_dev -c "SELECT current_database(), current_user;"');
run('docker exec dineflow-postgres-test psql -U dineflow_test -d dineflow_test -c "SELECT current_database(), current_user;"');

run('pnpm --filter @dineflow/contracts build');
run('pnpm --filter @dineflow/api-client build');
run('pnpm --filter @dineflow/ui build');
run('pnpm --filter @dineflow/api prisma:generate');
run('pnpm typecheck');
run('pnpm lint');
run('pnpm build');
run('pnpm test');
run('pnpm test:int');

console.log('\nCore M1-FC verification complete. See docs/milestones/M1_FINAL_CORRECTIONS/M1_FC_CODEX_REVERIFICATION_GUIDE.md for Nginx HTTP/HTTPS Playwright E2E steps.');
