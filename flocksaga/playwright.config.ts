import { defineConfig } from '@playwright/test';

const fallbackExecutable = '/Volumes/PJ DRIVE/Users/poshstudio/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || fallbackExecutable;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5188',
    viewport: { width: 1440, height: 900 },
    launchOptions: executablePath ? { executablePath } : {},
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
