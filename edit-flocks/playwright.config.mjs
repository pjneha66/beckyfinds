import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:4173',
    viewport: { width: 390, height: 844 },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npx wrangler dev --ip 127.0.0.1 --port 4173',
        port: 4173,
        reuseExistingServer: false,
        timeout: 45_000,
      },
});
