import { defineConfig } from 'file:///F:/DineFlow/node_modules/@playwright/test/index.mjs';
export default defineConfig({ testDir: 'F:/DineFlow/tests/e2e', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: 'F:/DineFlow-Review-Packages/R04_H_GUEST_20261222T180722Z-claude/evidence/diag/guestfix-latency-3-20261222T182948Z-4fd9817c/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: 20000 } });
