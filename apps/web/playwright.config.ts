import { defineConfig, devices } from "@playwright/test";

// E2E tests. Assumes the API (:5000) and web (:5173) are running, or let
// Playwright start the web dev server via `webServer` below.
// In CI, E2E_BASE_URL points at the built app served by the API, so no dev server starts.
const externalBaseUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: externalBaseUrl ?? "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:5173",
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
