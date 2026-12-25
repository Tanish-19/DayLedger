import { defineConfig } from "@playwright/test";

const baseURL = process.env.DAYLEDGER_TEST_URL ?? "http://127.0.0.1:3100";
const external = Boolean(process.env.DAYLEDGER_TEST_URL);
const fixtureEnvironment = {
  APP_URL: baseURL,
  SUPABASE_URL: "http://127.0.0.1:3101",
  SUPABASE_PUBLISHABLE_KEY: "fixture-publishable-key",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-service-key",
  DAYLEDGER_ADMIN_ID: "7d987ae6-99f2-4b97-adab-f4bc2c328c10",
  RATE_LIMIT_SECRET: "test-environment-only-secret-00000000",
};
export default defineConfig({
  testDir: "./tests",
  testMatch: external ? "**/*.live.spec.ts" : "**/*.browser.spec.ts",
  workers: 1,
  timeout: 35_000,
  use: {
    baseURL,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
  },
  webServer: external ? undefined : [
    { command: "node tests/supabase-fixture.mjs", url: "http://127.0.0.1:3101/ready", timeout: 15_000 },
    { command: "npm run start -- --hostname 127.0.0.1 --port 3100", url: baseURL, env: fixtureEnvironment, timeout: 35_000 },
  ],
});
