import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'historical-ui.spec.ts', workers: 1, timeout: 240000, use: { browserName: 'chromium' } });
