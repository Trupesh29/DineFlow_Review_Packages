import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'clean-version.spec.ts',timeout:120_000,workers:1,use:{browserName:'chromium'}});
