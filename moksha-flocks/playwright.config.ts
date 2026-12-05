import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL: "http://127.0.0.1:4400" },
  webServer: process.env.MOKSHA_TEST_ORIGIN ? undefined : {
    command: "node scripts/preview.mjs",
    env: { PORT: "4400" },
    url: "http://127.0.0.1:4400/en/",
    reuseExistingServer: !process.env.CI,
  },
});
