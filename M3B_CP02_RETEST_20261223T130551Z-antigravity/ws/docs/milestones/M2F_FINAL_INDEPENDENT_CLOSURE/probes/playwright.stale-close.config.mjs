import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const probeDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: probeDir,
  testMatch: 'stale-close-mutation.spec.ts',
  timeout: 180_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  reporter: 'line',
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:8080',
    headless: true,
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--disable-dev-shm-usage'] },
  },
});
