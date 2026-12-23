import {defineConfig, devices} from "@playwright/test";

export default defineConfig({
  expect: {
    timeout: 5_000,
  },
  fullyParallel: true,
  projects: [
    {
      name: "chromium",
      use: {...devices["Desktop Chrome"]},
    },
    {
      name: "firefox",
      use: {...devices["Desktop Firefox"]},
    },
    {
      name: "webkit",
      use: {...devices["Desktop Safari"]},
    },
  ],
  reporter: "list",
  retries: process.env.CI ? 1 : 0,
  testDir: "./tests/e2e",
  timeout: 15_000,
  use: {
    actionTimeout: 5_000,
    baseURL: "http://127.0.0.1:4173",
    navigationTimeout: 10_000,
    trace: "on-first-retry",
  },
  webServer: {
    command: process.env.CI
      ? "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
      : "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
    url: "http://127.0.0.1:4173",
  },
});
