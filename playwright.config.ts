import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

// Tests sign Stripe webhook payloads with the same secret as the app (STRIPE_WEBHOOK_SECRET).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/**
 * End-to-end tests against an app connected to the LOCAL Supabase stack, with no
 * ANTHROPIC_API_KEY (offline answer mode), so they cost nothing and are deterministic.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npx next dev -p 3000",
        url: baseURL,
        reuseExistingServer: true,
        env: { ANTHROPIC_API_KEY: "" },
        timeout: 120_000,
      },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /extension\.spec\.ts/,
    },
    // Loads the real Chrome extension (its own persistent browser, see the spec).
    { name: "extension", use: { ...devices["Desktop Chrome"] }, testMatch: /extension\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /(widget|landing)\.spec\.ts/ },
  ],
});
