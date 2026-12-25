import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:8799',
    headless: true,
  },
  webServer: {
    command: 'npx --yes wrangler dev -c wrangler.toml -c wrangler.relay.toml --port 8799',
    url: 'http://127.0.0.1:8799/',
    reuseExistingServer: true,
    timeout: 45_000,
  },
});
