import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'focused-browser.spec.ts',
  timeout: 240_000,
  workers: 1,
  use: { browserName: 'chromium' },
});
