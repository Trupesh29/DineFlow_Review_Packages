import { defineConfig } from 'file:///F:/DineFlow/.verification-cache/r04hc-baseline/node_modules/@playwright/test/index.mjs';
export default defineConfig({ testDir: 'F:/DineFlow/.verification-cache/r04hc-baseline/tests/e2e', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: 'F:/DineFlow-Review-Packages/R04_H_CONT_20261222T164405Z-claude/evidence/diag/lat-base-4-20261222T170830Z-d27409f6/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: 20000 } });
