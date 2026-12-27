import { defineConfig } from 'file:///F:/DineFlow/node_modules/@playwright/test/index.mjs';
export default defineConfig({ testDir: 'F:/DineFlow/tests/e2e', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: 'F:/DineFlow-Review-Packages/R04_H_CONT_20261222T164405Z-claude/evidence/diag/repro-head-5-20261222T165158Z-8e062ffd/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: 20000 } });
