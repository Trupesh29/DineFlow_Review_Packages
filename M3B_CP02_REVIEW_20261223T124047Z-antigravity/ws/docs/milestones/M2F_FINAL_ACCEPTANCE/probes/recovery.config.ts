import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'recovery-evidence.spec.ts', workers: 1, timeout: 480000, use: { browserName: 'chromium' } });
