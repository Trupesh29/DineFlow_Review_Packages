import { defineConfig } from 'file:///F:/DineFlow/.verification-cache/r04hc-baseline/node_modules/@playwright/test/index.mjs';
export default defineConfig({ testDir: 'F:/DineFlow/.verification-cache/r04hc-repro/race', timeout: 30000,
  reporter: [['list'], ['json', { outputFile: 'F:/DineFlow-Review-Packages/R04_H_CONT_20261222T164405Z-claude/evidence/diag/h1-base-20261222T171309Z-35004f43/report.json' }]],
  use: { headless: true, trace: 'on', screenshot: 'on', actionTimeout: 20000 } });
