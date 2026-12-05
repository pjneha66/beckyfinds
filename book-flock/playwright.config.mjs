import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:8796',
    headless: true,
  },
  webServer: {
    command: 'npx --yes wrangler dev --port 8796',
    url: 'http://127.0.0.1:8796/',
    reuseExistingServer: true,
    timeout: 45_000,
  },
});
