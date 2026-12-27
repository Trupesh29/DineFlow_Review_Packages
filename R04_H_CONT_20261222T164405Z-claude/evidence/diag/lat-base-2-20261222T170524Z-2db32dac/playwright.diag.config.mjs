import { defineConfig } from 'file:///F:/DineFlow/.verification-cache/r04hc-baseline/node_modules/@playwright/test/index.mjs';
export default defineConfig({ testDir: 'F:/DineFlow/.verification-cache/r04hc-baseline/tests/e2e', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: 'F:/DineFlow-Review-Packages/R04_H_CONT_20261222T164405Z-claude/evidence/diag/lat-base-2-20261222T170524Z-2db32dac/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: 20000 } });
