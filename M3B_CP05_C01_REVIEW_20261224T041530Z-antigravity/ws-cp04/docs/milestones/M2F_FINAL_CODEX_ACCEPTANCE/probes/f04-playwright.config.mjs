import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: here,
  testMatch: 'f04-held-close.spec.mjs',
  timeout: 120_000,
  retries: 0,
  workers: 1,
  reporter: 'line',
  use: { headless: true },
});
