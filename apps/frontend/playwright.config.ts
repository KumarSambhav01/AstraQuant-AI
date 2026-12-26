import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests of the real website against a small fake backend
 * (e2e/mock-backend.mjs), so they need no database, keys or internet.
 * Build first with NEXT_PUBLIC_API_URL=http://localhost:5055/api (see README).
 */
export default defineConfig({
  testDir: "./e2e",
  // The fake backend keeps one shared state.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
    // PLAYWRIGHT_CHANNEL=chrome uses the installed Chrome instead of a download.
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node e2e/mock-backend.mjs", url: "http://localhost:5055/api/health" },
    { command: "pnpm exec next start -p 3100", url: "http://localhost:3100/login" },
  ],
});
