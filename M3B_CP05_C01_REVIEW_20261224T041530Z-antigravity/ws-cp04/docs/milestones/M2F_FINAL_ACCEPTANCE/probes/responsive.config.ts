import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.', testMatch: 'responsive.spec.ts', timeout: 600_000, workers: 1,
  use: { browserName: 'chromium' },
});
